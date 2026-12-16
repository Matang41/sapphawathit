import admin from "firebase-admin";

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

    const publicPageVersion = String(episode.pageVersion || "legacy_v1").replace(/[^a-z0-9_-]/gi, "").slice(0, 80);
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

    const publicPagesRef = db.ref("c/spw/public/novelReader/pages/" + id + "/" + publicPageVersion);
    // Copy to an isolated version. Keep the previously published page set
    // intact until every new page has been written and metadata is switched.
    for (let i = 0; i < Object.keys(orderedPages).length; i += 1) {
      const pageNo = String(i + 1);
      await publicPagesRef.child(pageNo).set(orderedPages[pageNo]);
    }

    // Publish episode metadata only after all page images have been copied.
    await db.ref("c/spw/public/novelReader/episodes/" + id).set(publicEpisode);
    await episodeRef.update({
      status: "published",
      publishStatus: "published",
      publishError: null,
      publishedAt: now,
      lastPublishAttemptAt: now
    });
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
