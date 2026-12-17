import admin from "firebase-admin";
import sharp from "sharp";

const rawServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT;
const databaseURL = process.env.FIREBASE_DATABASE_URL;
if (!rawServiceAccount || !databaseURL) {
  throw new Error("Missing FIREBASE_SERVICE_ACCOUNT or FIREBASE_DATABASE_URL GitHub Actions secret. Add both in Settings > Secrets and variables > Actions.");
}

const serviceAccount = JSON.parse(rawServiceAccount);
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL
});

const db = admin.database();
const escapeXml = value => String(value).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");

async function embedCopyrightWatermark(dataUrl, episode) {
  const comma = dataUrl.indexOf(",");
  const supported = ["data:image/jpeg;base64,", "data:image/png;base64,", "data:image/webp;base64,"].some(prefix => dataUrl.startsWith(prefix));
  if (comma < 0 || !supported) throw new Error("รูปแบบภาพไม่รองรับสำหรับใส่ลายน้ำ");
  const input = Buffer.from(dataUrl.slice(comma + 1), "base64");
  const metadata = await sharp(input).metadata();
  const width = Number(metadata.width) || 0;
  const height = Number(metadata.height) || 0;
  if (!width || !height || width * height > 18000000) throw new Error("ขนาดภาพเกินขีดจำกัดสำหรับใส่ลายน้ำ");
  const episodeLabel = "EP." + (Number(episode.number) || 1);
  const mark = escapeXml("© SAPPHAWATHIT · OFFICIAL READER · " + episodeLabel + " · NO REPOST");
  const fontSize = Math.max(22, Math.min(54, Math.round(width / 40)));
  const tileWidth = Math.max(700, fontSize * 22);
  const tileHeight = Math.max(360, fontSize * 9);
  const svgText = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '"><defs><pattern id="wm" width="' + tileWidth + '" height="' + tileHeight + '" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)"><text x="0" y="' + (fontSize * 3) + '" font-family="Arial,sans-serif" font-size="' + fontSize + '" font-weight="700" fill="#ffffff" fill-opacity=".28" stroke="#221127" stroke-opacity=".48" stroke-width="2">' + mark + '</text><text x="' + Math.round(tileWidth/2) + '" y="' + (fontSize * 7) + '" font-family="Arial,sans-serif" font-size="' + fontSize + '" font-weight="700" fill="#ffffff" fill-opacity=".28" stroke="#221127" stroke-opacity=".48" stroke-width="2">' + mark + '</text></pattern></defs><rect width="100%" height="100%" fill="url(#wm)"/><rect x="' + Math.max(0,width-350) + '" y="' + Math.max(0,height-58) + '" width="330" height="40" rx="8" fill="#251329" fill-opacity=".66"/><text x="' + (width-34) + '" y="' + (height-32) + '" text-anchor="end" font-family="Arial,sans-serif" font-size="20" font-weight="700" fill="#ffffff">© SAPPHAWATHIT · ' + episodeLabel + '</text></svg>';
  const svg = Buffer.from(svgText);
  for (const quality of [90, 86, 82, 78, 74]) {
    const output = await sharp(input).rotate().composite([{ input: svg }]).webp({ quality, effort: 4 }).toBuffer();
    const encoded = "data:image/webp;base64," + output.toString("base64");
    if (encoded.length <= 2200000) return encoded;
  }
  throw new Error("ภาพหลังใส่ลายน้ำยังใหญ่เกินกำหนด กรุณาลดขนาดภาพต้นฉบับ");
}

const root = db.ref();
const now = Date.now();
const draftSnapshot = await db.ref("c/spw/novelDrafts/episodes").get();
const drafts = draftSnapshot.val() || {};
let published = 0;
let errors = 0;
let ignored = 0;

for (const [id, episode] of Object.entries(drafts)) {
  if (!/^[a-z0-9_-]{4,80}$/i.test(id)) {
    console.warn("Ignoring invalid episode ID:", id);
    ignored += 1;
    continue;
  }
  if (!episode || episode.status !== "scheduled" ||
      !Number.isFinite(Number(episode.publishAt)) ||
      Number(episode.publishAt) > now) {
    continue;
  }

  const episodeRef = db.ref("c/spw/novelDrafts/episodes/" + id);
  try {
    await episodeRef.update({ publishStatus: "processing", publishError: null, lastPublishAttemptAt: now });

    const pageRoot = db.ref("c/spw/novelDraftPages/" + id);
    const pageRef = episode.pageVersion
      ? pageRoot.child(String(episode.pageVersion))
      : pageRoot;
    const pageSnapshot = await pageRef.get();
    const pages = pageSnapshot.val() || {};
    const pageKeys = Object.keys(pages)
      .filter(key => /^\d+$/.test(key))
      .sort((a, b) => Number(a) - Number(b));

    if (!pageKeys.length || pageKeys.length > 20) {
      throw new Error("ไม่พบภาพหน้าตอน หรือจำนวนภาพเกิน 20 หน้า");
    }

    const orderedPages = {};
    pageKeys.forEach((key, index) => {
      const value = pages[key];
      if (typeof value !== "string" ||
          !/^data:image\/(jpeg|png|webp);base64,/i.test(value) ||
          value.length > 2200000) {
        throw new Error("ข้อมูลภาพหน้า " + (index + 1) + " ไม่สมบูรณ์หรือมีขนาดเกินกำหนด");
      }
      orderedPages[String(index + 1)] = value;
    });

    const cover = typeof episode.cover === "string" &&
      (/^https:\/\//i.test(episode.cover) || /^assets\/novel\/[a-z0-9._-]+$/i.test(episode.cover))
      ? episode.cover
      : null;
    const youtubeVideoId = String(episode.youtubeVideoId || "").trim();
    if (youtubeVideoId && !/^[A-Za-z0-9_-]{11}$/.test(youtubeVideoId)) {
      throw new Error("รหัสวิดีโอ YouTube ไม่ถูกต้อง");
    }

    const category = String(episode.category || "").trim().slice(0, 60);
    const seriesId = String(episode.seriesId || "").trim().replace(/[^a-z0-9_-]/gi, "").slice(0, 100);
    const seriesTitle = String(episode.seriesTitle || "").trim().slice(0, 120);
    const continuity = ["ongoing", "scheduled", "final"].includes(episode.continuity) ? episode.continuity : "ongoing";
    const nextEpisodeAt = continuity === "scheduled" && Number.isFinite(Number(episode.nextEpisodeAt)) && Number(episode.nextEpisodeAt) > 0
      ? Number(episode.nextEpisodeAt)
      : null;
    const nextEpisodeTitle = continuity === "scheduled" ? String(episode.nextEpisodeTitle || "").trim().slice(0, 120) : "";
    const rawHashtags = Array.isArray(episode.hashtags) ? episode.hashtags : [];
    const hashtags = [...new Set(rawHashtags.map(tag => String(tag || "").replace(/^#+/, "").trim())
      .filter(tag => {
        const chars = Array.from(tag);
        return chars.length > 0 && chars.length <= 40 &&
          chars.every(ch => {
            const cp = ch.codePointAt(0);
            return (cp >= 0x0E00 && cp <= 0x0E7F) || /[A-Za-z0-9_-]/.test(ch);
          });
      }))].slice(0, 12);

    const publicPageVersion = "protected_" + String(episode.pageVersion || "legacy").replace(/[^a-z0-9_-]/gi, "").slice(0, 44) + "_" + now.toString(36);
    const publicEpisode = {
      title: String(episode.title || "").slice(0, 120),
      synopsis: String(episode.synopsis || "").slice(0, 600),
      cover,
      number: Number(episode.number) || 1,
      pageCount: pageKeys.length,
      pageVersion: publicPageVersion,
      youtubeVideoId: youtubeVideoId || null,
      youtubeAutoplay: episode.youtubeAutoplay !== false,
      category: category || "ยังไม่จัดหมวดหมู่",
      hashtags,
      seriesId: seriesId || null,
      seriesTitle: seriesTitle || null,
      continuity,
      nextEpisodeAt,
      nextEpisodeTitle: nextEpisodeTitle || null,
      status: "published",
      publishedAt: now,
      order: Number(episode.order) || Number(episode.number) || 1
    };

    const publicEpisodeRef = db.ref("c/spw/public/novelReader/episodes/" + id);
    const oldPublic = (await publicEpisodeRef.get()).val() || null;
    const publicPagesRef = db.ref("c/spw/public/novelReader/pages/" + id + "/" + publicPageVersion);
    // Copy to an isolated version. Keep the previously published page set
    // intact until every new page has been written and metadata is switched.
    for (let i = 0; i < Object.keys(orderedPages).length; i += 1) {
      const pageNo = String(i + 1);
      const protectedPage = await embedCopyrightWatermark(orderedPages[pageNo], episode);
      await publicPagesRef.child(pageNo).set(protectedPage);
    }

    // Publish episode metadata only after all page images have been copied.
    await publicEpisodeRef.set(publicEpisode);
    await episodeRef.update({
      status: "published",
      publishStatus: "published",
      publishError: null,
      publishedAt: now,
      lastPublishAttemptAt: now
    });
    if (oldPublic && oldPublic.pageVersion && oldPublic.pageVersion !== publicPageVersion) {
      try {
        await db.ref("c/spw/public/novelReader/pages/" + id + "/" + oldPublic.pageVersion).remove();
      } catch (cleanupError) {
        console.warn("Could not remove previous public page version:", id, cleanupError.message || cleanupError);
      }
    } else if (oldPublic && !oldPublic.pageVersion) {
      try {
        const legacyPages = (await db.ref("c/spw/public/novelReader/pages/" + id).get()).val() || {};
        for (const key of Object.keys(legacyPages).filter(value => /^[0-9]+$/.test(value))) {
          await db.ref("c/spw/public/novelReader/pages/" + id + "/" + key).remove();
        }
      } catch (cleanupError) {
        console.warn("Could not remove legacy public page files:", id, cleanupError.message || cleanupError);
      }
    }
    published += 1;
    console.log("Published scheduled episode:", id, publicEpisode.title);
  } catch (error) {
    errors += 1;
    const message = String(error && error.message || error).slice(0, 300);
    console.error("Could not publish scheduled episode:", id, message);
    try {
      await episodeRef.update({
        publishStatus: "error",
        publishError: message,
        lastPublishAttemptAt: now
      });
    } catch (statusError) {
      console.error("Could not write publish error status:", id, statusError);
    }
  }
}

console.log("Scheduled novel publication finished.", { published, errors, ignored });
await admin.app().delete();
