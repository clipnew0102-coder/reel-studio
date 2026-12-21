// Pulls views/likes of published posts from Zernio so the agent can learn what works.
import { db, getSetting, log } from "./db.js";
import { zapi } from "./publish/zernio.js";
import { matchJob } from "./comments.js";

export async function syncAnalytics() {
  if (!getSetting("zernio_api_key") || !getSetting("zernio_profile_id")) return;
  const from = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
  const data = await zapi("GET", "/analytics", null, { query: { profileId: getSetting("zernio_profile_id"), fromDate: from, limit: 100 } });
  const totals = new Map();
  for (const p of data.posts || []) {
    const id = matchJob(p.content);
    if (!id) continue;
    const t = totals.get(id) || { views: 0, likes: 0 };
    t.views += Number(p.analytics?.views || p.analytics?.impressions || 0);
    t.likes += Number(p.analytics?.likes || 0);
    totals.set(id, t);
  }
  const up = db.prepare("UPDATE jobs SET views=?, likes=? WHERE id=?");
  for (const [id, t] of totals) up.run(t.views, t.likes, id);
  if (totals.size) log("analytics", `updated ${totals.size} videos`);
}

// Text block for the agent: best and weakest recent videos of a series.
export function performanceNotes(series) {
  const rows = db.prepare(`SELECT format, meta, views, likes FROM jobs WHERE series=? AND views IS NOT NULL
                           ORDER BY id DESC LIMIT 30`).all(series);
  if (rows.length < 3) return "";
  const fmt = (r) => { const m = JSON.parse(r.meta); return `- ${r.views} views, ${r.likes} likes — [${r.format || ""}] "${m.title}"`; };
  const sorted = rows.slice().sort((a, b) => b.views - a.views);
  return `Best performers (do more of what these did):\n${sorted.slice(0, 4).map(fmt).join("\n")}\n` +
    `Weakest (avoid what these did):\n${sorted.slice(-3).map(fmt).join("\n")}`;
}
