import admin from "firebase-admin";

const rawServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT;
const databaseURL = process.env.FIREBASE_DATABASE_URL;
if (!rawServiceAccount || !databaseURL) {
  throw new Error("Missing FIREBASE_SERVICE_ACCOUNT or FIREBASE_DATABASE_URL GitHub Actions secret.");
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
let skipped = 0;

for (const [id, episode] of Object.entries(drafts)) {
  if (!/^[a-z0-9_-]{4,80}$/i.test(id)) {
    console.warn("Skipping invalid episode ID:", id);
    skipped += 1;
    continue;
  }
  if (!episode || episode.status !== "scheduled" ||
      !Number.isFinite(Number(episode.publishAt)) ||
      Number(episode.publishAt) > now) {
    continue;
  }

  const existing = await db.ref("c/spw/public/novelReader/episodes/" + id).get();
  if (existing.exists()) {
    await db.ref("c/spw/novelDrafts/episodes/" + id + "/status").set("published");
    continue;
  }

  const pageSnapshot = await db.ref("c/spw/novelDraftPages/" + id).get();
  const pages = pageSnapshot.val() || {};
  const pageKeys = Object.keys(pages).sort((a, b) => Number(a) - Number(b));
  if (!pageKeys.length || pageKeys.length > 20) {
    console.warn("Skipping episode with missing or excessive pages:", id);
    skipped += 1;
    continue;
  }

  const orderedPages = {};
  pageKeys.forEach((key, index) => {
    const value = pages[key];
    if (typeof value === "string" && /^data:image\/(jpeg|png|webp);base64,/i.test(value)) {
      orderedPages[String(index + 1)] = value;
    }
  });
  if (Object.keys(orderedPages).length !== pageKeys.length) {
    console.warn("Skipping episode with invalid page data:", id);
    skipped += 1;
    continue;
  }

  const cover = typeof episode.cover === "string" && /^https:\/\//i.test(episode.cover)
    ? episode.cover
    : null;
  const publicEpisode = {
    title: String(episode.title || "").slice(0, 120),
    synopsis: String(episode.synopsis || "").slice(0, 600),
    cover,
    number: Number(episode.number) || 1,
    pageCount: pageKeys.length,
    status: "published",
    publishedAt: now,
    order: Number(episode.order) || Number(episode.number) || 1
  };

  const updates = {};
  updates["c/spw/public/novelReader/episodes/" + id] = publicEpisode;
  updates["c/spw/public/novelReader/pages/" + id] = orderedPages;
  updates["c/spw/novelDrafts/episodes/" + id + "/status"] = "published";
  updates["c/spw/novelDrafts/episodes/" + id + "/publishedAt"] = now;

  await root.update(updates);
  published += 1;
  console.log("Published scheduled episode:", id, publicEpisode.title);
}

console.log("Scheduled novel publication finished.", { published, skipped });
await admin.app().delete();