// Optional: publish WhatIfLabs straight to its own YouTube channel with the YouTube Data API.
// The owner creates a Google Cloud OAuth client (Web application) and pastes its id/secret in
// Settings, then clicks "Connect WhatIfLabs YouTube". Only the refresh token is stored.
import fs from "node:fs";
import { getSetting, setSetting } from "../db.js";

// upload = post videos; force-ssl = read/reply/moderate comments on the channel.
const SCOPE = "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.force-ssl";

export function authUrl(redirectUri, state) {
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.search = new URLSearchParams({
    client_id: getSetting("google_client_id"), redirect_uri: redirectUri, response_type: "code",
    scope: SCOPE, access_type: "offline", prompt: "consent", state,
  });
  return u.toString();
}

export async function exchangeCode(code, redirectUri) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code, redirect_uri: redirectUri, grant_type: "authorization_code",
      client_id: getSetting("google_client_id"), client_secret: getSetting("google_client_secret"),
    }),
  });
  const data = await res.json();
  if (!data.refresh_token) throw new Error("Google did not return a refresh token: " + JSON.stringify(data).slice(0, 200));
  setSetting("google_refresh_key", data.refresh_token);
  const ch = await (await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true",
    { headers: { Authorization: `Bearer ${data.access_token}` } })).json();
  setSetting("youtube_channel_title", ch.items?.[0]?.snippet?.title || "connected");
  setSetting("youtube_channel_id", ch.items?.[0]?.id || "");
}

export async function accessToken() {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token", refresh_token: getSetting("google_refresh_key"),
      client_id: getSetting("google_client_id"), client_secret: getSetting("google_client_secret"),
    }),
  });
  const data = await res.json();
  if (!data.access_token) throw new Error("YouTube token refresh failed: " + JSON.stringify(data).slice(0, 200));
  return data.access_token;
}

export async function uploadToYouTube(job, meta, file) {
  const token = await accessToken();
  const when = job.publish_at && new Date(job.publish_at) > new Date(Date.now() + 120000) ? job.publish_at : null;
  const body = {
    snippet: { title: meta.title.slice(0, 100), description: meta.description, tags: meta.tags || [], categoryId: "28" },
    status: when
      ? { privacyStatus: "private", publishAt: when, selfDeclaredMadeForKids: false }
      : { privacyStatus: "public", selfDeclaredMadeForKids: false },
  };
  const size = fs.statSync(file).size;
  const init = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json",
      "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": String(size) },
    body: JSON.stringify(body),
  });
  if (!init.ok) throw new Error(`YouTube upload init ${init.status}: ${(await init.text()).slice(0, 300)}`);
  const put = await fetch(init.headers.get("location"), {
    method: "PUT", headers: { "Content-Type": "video/mp4", "Content-Length": String(size) },
    body: fs.createReadStream(file), duplex: "half",
  });
  const data = await put.json();
  if (!data.id) throw new Error("YouTube upload failed: " + JSON.stringify(data).slice(0, 300));
  return { youtube: data.id, url: `https://youtube.com/shorts/${data.id}`, when: when || "now" };
}

// ---- Comments on the WhatIfLabs channel (YouTube Data API) ----
async function yt(method, path, query = {}, body) {
  const token = await accessToken();
  const u = new URL("https://www.googleapis.com/youtube/v3/" + path);
  u.search = new URLSearchParams(query);
  const res = await fetch(u, {
    method, headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`YouTube ${method} ${path} ${res.status}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : {};
}

async function channelId() {
  let id = getSetting("youtube_channel_id");
  if (!id) {
    const ch = await yt("GET", "channels", { part: "id", mine: "true" });
    id = ch.items?.[0]?.id || "";
    if (id) setSetting("youtube_channel_id", id);
  }
  if (!id) throw new Error("WhatIfLabs channel id not found");
  return id;
}

// Newest comment threads on the whole channel, grouped by video.
export async function channelComments() {
  const me = await channelId();
  const data = await yt("GET", "commentThreads", {
    part: "snippet,replies", allThreadsRelatedToChannelId: me, maxResults: "100", order: "time", textFormat: "plainText",
  });
  const byVideo = new Map();
  for (const t of data.items || []) {
    const top = t.snippet?.topLevelComment;
    const s = top?.snippet || {};
    const replies = t.replies?.comments || [];
    const c = {
      id: top?.id, videoId: t.snippet?.videoId,
      author: s.authorDisplayName || "", text: s.textDisplay || s.textOriginal || "",
      isOwner: s.authorChannelId?.value === me,
      ownerReplied: replies.some((r) => r.snippet?.authorChannelId?.value === me),
    };
    if (!c.id || !c.videoId) continue;
    if (!byVideo.has(c.videoId)) byVideo.set(c.videoId, []);
    byVideo.get(c.videoId).push(c);
  }
  return byVideo;
}

export async function replyComment(parentId, text) {
  return yt("POST", "comments", { part: "snippet" }, { snippet: { parentId, textOriginal: text } });
}

export async function rejectComment(id) {
  return yt("POST", "comments/setModerationStatus", { id, moderationStatus: "rejected" });
}

export async function videoTitle(videoId) {
  const d = await yt("GET", "videos", { part: "snippet", id: videoId });
  return d.items?.[0]?.snippet?.title || "";
}

// Stats of the newest uploads on the connected channel + the channel's own totals.
export async function channelStats() {
  const ch = await yt("GET", "channels", { part: "contentDetails,statistics,snippet", mine: "true" });
  const c = ch.items?.[0];
  if (!c) return null;
  const uploads = c.contentDetails?.relatedPlaylists?.uploads;
  const pl = uploads ? await yt("GET", "playlistItems", { part: "contentDetails", playlistId: uploads, maxResults: "50" }) : { items: [] };
  const ids = (pl.items || []).map((i) => i.contentDetails?.videoId).filter(Boolean);
  const vids = ids.length ? await yt("GET", "videos", { part: "snippet,statistics", id: ids.join(",") }) : { items: [] };
  return {
    channel: { id: c.id, title: c.snippet?.title, subscribers: Number(c.statistics?.subscriberCount || 0), views: Number(c.statistics?.viewCount || 0) },
    videos: (vids.items || []).map((v) => ({
      id: v.id, title: v.snippet?.title || "", published_at: v.snippet?.publishedAt,
      thumb: v.snippet?.thumbnails?.high?.url || v.snippet?.thumbnails?.default?.url || "",
      views: Number(v.statistics?.viewCount || 0), likes: Number(v.statistics?.likeCount || 0), comments: Number(v.statistics?.commentCount || 0),
    })),
  };
}
