// Zernio REST API (v1): media upload, posts, comments.
import fs from "node:fs";
import crypto from "node:crypto";
import { getSetting } from "../db.js";

const BASE = "https://zernio.com/api/v1";

export async function zapi(method, p, body, { query, idempotencyKey } = {}) {
  const key = getSetting("zernio_api_key");
  if (!key) throw new Error("Zernio API key is not set (Settings)");
  const url = new URL(BASE + p);
  for (const [k, v] of Object.entries(query || {})) if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, v);
  const headers = { Authorization: `Bearer ${key}` };
  if (body) headers["Content-Type"] = "application/json";
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  const res = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = { raw: text }; }
  if (!res.ok && res.status !== 409) {
    throw new Error(`Zernio ${method} ${p} → ${res.status}: ${(data.error || data.message || text).toString().slice(0, 300)}`);
  }
  return data;
}

export async function uploadVideo(file) {
  const pre = await zapi("POST", "/media/presign", { filename: "reel.mp4", contentType: "video/mp4" });
  const uploadUrl = pre.uploadUrl || pre.data?.uploadUrl;
  const publicUrl = pre.publicUrl || pre.data?.publicUrl || pre.url;
  const size = fs.statSync(file).size;
  const res = await fetch(uploadUrl, {
    method: "PUT", headers: { "Content-Type": "video/mp4", "Content-Length": String(size) },
    body: fs.createReadStream(file), duplex: "half",
  });
  if (!res.ok) throw new Error(`Upload failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
  return publicUrl;
}

// One post per platform, so YouTube and Instagram each get their own text.
export async function publishDreamtown(job, meta, file) {
  const yt = getSetting("zernio_youtube_account");
  const ig = getSetting("zernio_instagram_account");
  if (!yt && !ig) throw new Error("No Zernio YouTube/Instagram account id in Settings");
  const url = await uploadVideo(file);
  const when = job.publish_at && new Date(job.publish_at) > new Date(Date.now() + 120000) ? job.publish_at : null;
  const timing = when ? { scheduledFor: when, timezone: "UTC" } : { publishNow: true };
  const out = {};
  if (yt) {
    const r = await zapi("POST", "/posts", {
      content: meta.description,
      tags: (meta.tags || []).slice(0, 15),
      mediaItems: [{ type: "video", url }],
      platforms: [{
        platform: "youtube", accountId: yt,
        platformSpecificData: { title: meta.title.slice(0, 100), visibility: "public", categoryId: "1", madeForKids: false },
      }],
      ...timing,
    }, { idempotencyKey: `rs-${job.id}-yt` });
    out.youtube = r.post?._id || r._id || r.post?.id || r;
  }
  if (ig) {
    const r = await zapi("POST", "/posts", {
      content: meta.instagram_caption,
      mediaItems: [{ type: "video", url }],
      platforms: [{ platform: "instagram", accountId: ig, platformSpecificData: { contentType: "reels" } }],
      ...timing,
    }, { idempotencyKey: `rs-${job.id}-ig` });
    out.instagram = r.post?._id || r._id || r.post?.id || r;
  }
  return { ...out, when: when || "now" };
}

export const newKey = () => crypto.randomUUID();
