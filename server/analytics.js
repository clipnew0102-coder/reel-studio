// Pulls post stats + follower history (Zernio for Dream town, YouTube API for WhatIfLabs)
// into the posts / followers tables. The dashboard graphs and the "brain" read from there.
import { db, getSetting, log } from "./db.js";
import { zapi } from "./publish/zernio.js";
import { matchJob } from "./comments.js";
import { channelStats } from "./publish/youtube.js";

const upsert = db.prepare(`INSERT INTO posts(key,platform,post_id,url,job_id,series,title,published_at,thumb,views,likes,comments,shares,avg_watch_ms,skip_rate,duration_s,updated_at)
  VALUES(@key,@platform,@post_id,@url,@job_id,@series,@title,@published_at,@thumb,@views,@likes,@comments,@shares,@avg_watch_ms,@skip_rate,@duration_s,datetime('now'))
  ON CONFLICT(key) DO UPDATE SET url=excluded.url, job_id=COALESCE(excluded.job_id,posts.job_id), title=excluded.title, thumb=excluded.thumb,
  views=excluded.views, likes=excluded.likes, comments=excluded.comments, shares=excluded.shares, avg_watch_ms=excluded.avg_watch_ms,
  skip_rate=excluded.skip_rate, duration_s=excluded.duration_s, updated_at=datetime('now')`);
const fol = db.prepare(`INSERT INTO followers(platform,account,day,followers,total_views) VALUES(?,?,?,?,?)
  ON CONFLICT(platform,account,day) DO UPDATE SET followers=excluded.followers, total_views=COALESCE(excluded.total_views,followers.total_views)`);

// A post belongs to a job when its text starts like the job's title/caption, or its id is in publish_result.
function jobForPost(content, ids) {
  const byText = matchJob(content);
  if (byText) return byText;
  for (const id of ids.filter(Boolean)) {
    const r = db.prepare("SELECT id FROM jobs WHERE publish_result LIKE ? LIMIT 1").get(`%${id}%`);
    if (r) return r.id;
  }
  return null;
}

async function syncZernio() {
  const profileId = getSetting("zernio_profile_id");
  if (!getSetting("zernio_api_key") || !profileId) return 0;
  const from = new Date(Date.now() - 180 * 864e5).toISOString().slice(0, 10);
  let n = 0;
  for (let page = 1; page <= 10; page++) {
    const data = await zapi("GET", "/analytics", null, { query: { profileId, fromDate: from, limit: 40, page, view: "summary" } });
    for (const p of data.posts || []) {
      const pl = p.platforms?.[0] || {};
      const a = p.analytics || {};
      const platform = p.platform || pl.platform || "?";
      const postId = pl.platformPostId || p._id;
      upsert.run({
        key: `${platform}:${postId}`, platform, post_id: postId, url: p.platformPostUrl || pl.platformPostUrl || "",
        job_id: jobForPost(p.content, [p._id, p.latePostId, postId]), series: "dreamtown",
        title: String(p.content || "").split("\n")[0].slice(0, 140), published_at: p.publishedAt || p.scheduledFor || null,
        thumb: platform === "youtube" ? `https://i.ytimg.com/vi/${postId}/hqdefault.jpg` : (p.thumbnailUrl || ""),
        views: Number(a.views || a.impressions || 0), likes: Number(a.likes || 0), comments: Number(a.comments || 0),
        shares: Number(a.shares || 0), avg_watch_ms: a.igReelsAvgWatchTime ? Number(a.igReelsAvgWatchTime) : null,
        skip_rate: a.reelsSkipRate != null ? Number(a.reelsSkipRate) : null, duration_s: a.videoDurationSeconds ? Number(a.videoDurationSeconds) : null,
      });
      n++;
    }
    if (page >= (data.pagination?.pages || 1)) break;
  }
  // Followers per day (Zernio refreshes once a day).
  const fs = await zapi("GET", "/accounts/follower-stats", null, { query: { profileId, fromDate: new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10) } });
  for (const acc of fs.accounts || []) {
    for (const pt of fs.stats?.[acc._id] || []) fol.run(acc.platform, acc.username || acc._id, pt.date, Math.round(pt.followers || 0), null);
    const today = new Date().toISOString().slice(0, 10);
    fol.run(acc.platform, acc.username || acc._id, today, Math.round(acc.currentFollowers || 0), acc.accountStats?.totalViews ?? null);
  }
  return n;
}

async function syncWhatIfLabs() {
  if (!getSetting("google_refresh_key")) return 0;
  const s = await channelStats();
  if (!s) return 0;
  for (const v of s.videos) {
    upsert.run({
      key: `youtube-wil:${v.id}`, platform: "youtube-wil", post_id: v.id, url: `https://youtube.com/shorts/${v.id}`,
      job_id: jobForPost(v.title, [v.id]), series: "whatiflabs", title: v.title, published_at: v.published_at, thumb: v.thumb,
      views: v.views, likes: v.likes, comments: v.comments, shares: 0, avg_watch_ms: null, skip_rate: null, duration_s: null,
    });
  }
  fol.run("youtube-wil", s.channel.title || "WhatIfLabs", new Date().toISOString().slice(0, 10), s.channel.subscribers, s.channel.views);
  return s.videos.length;
}

export async function syncAnalytics() {
  let n = 0;
  try { n += await syncZernio(); } catch (e) { log("analytics", `Zernio: ${e.message}`); }
  try { n += await syncWhatIfLabs(); } catch (e) { log("analytics", `WhatIfLabs: ${e.message}`); }
  // Roll post numbers up onto their jobs (YouTube + Instagram together).
  db.exec(`UPDATE jobs SET views=(SELECT SUM(views) FROM posts WHERE posts.job_id=jobs.id),
                          likes=(SELECT SUM(likes) FROM posts WHERE posts.job_id=jobs.id),
                          comments_n=(SELECT SUM(comments) FROM posts WHERE posts.job_id=jobs.id)
           WHERE id IN (SELECT job_id FROM posts WHERE job_id IS NOT NULL)`);
  if (n) log("analytics", `updated ${n} posts`);
  return n;
}

// Text block for the video agent: what the audience liked, with real numbers.
export function performanceNotes(series) {
  const rows = db.prepare(`SELECT format, meta, views, likes, comments_n FROM jobs WHERE series=? AND views IS NOT NULL AND meta IS NOT NULL
                           ORDER BY id DESC LIMIT 30`).all(series);
  if (rows.length < 3) return "";
  const fmt = (r) => { const m = JSON.parse(r.meta); return `- ${r.views} views, ${r.likes || 0} likes, ${r.comments_n || 0} comments — [${r.format || ""}] "${m.topic || m.title}"`; };
  const sorted = rows.slice().sort((a, b) => b.views - a.views);
  return `Best performers (do more of what these did: theme, hook, pace):\n${sorted.slice(0, 5).map(fmt).join("\n")}\n` +
    `Weakest (avoid what these did):\n${sorted.slice(-3).map(fmt).join("\n")}`;
}
