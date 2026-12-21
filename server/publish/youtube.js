// Optional: publish WhatIfLabs straight to its own YouTube channel with the YouTube Data API.
// The owner creates a Google Cloud OAuth client (Web application) and pastes its id/secret in
// Settings, then clicks "Connect WhatIfLabs YouTube". Only the refresh token is stored.
import fs from "node:fs";
import { getSetting, setSetting } from "../db.js";

const SCOPE = "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly";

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
}

async function accessToken() {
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
