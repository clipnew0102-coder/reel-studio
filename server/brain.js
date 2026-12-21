// The "brain": reads real numbers (views, likes, comments, votes) and decides what to make next.
// Every decision is saved on the job with its reasons, so the dashboard can show why.
import { db } from "./db.js";

const parse = (s) => { try { return JSON.parse(s || "null"); } catch { return null; } };
const root = (topic) => String(topic || "").replace(/\s*[-–:]?\s*part\s*\d+\s*$/i, "").trim();
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

export function votesFor(jobId) {
  const rows = db.prepare(`SELECT vote, COUNT(DISTINCT author || platform) n FROM comments_done
                           WHERE job_id=? AND vote IN ('A','B') GROUP BY vote`).all(jobId);
  const v = { A: 0, B: 0 };
  for (const r of rows) v[r.vote] = r.n;
  return v;
}

// Everything the graphs and the brain need, in one place.
export function insights() {
  const jobs = db.prepare(`SELECT id, series, format, status, meta, views, likes, comments_n, publish_at, created_at
                           FROM jobs WHERE meta IS NOT NULL ORDER BY id DESC LIMIT 300`).all()
    .map((j) => ({ ...j, meta: parse(j.meta) })).filter((j) => j.meta);
  const live = jobs.filter((j) => ["published", "scheduled"].includes(j.status));
  const measured = live.filter((j) => j.views != null);

  // By format (Dream town) and by series.
  const groups = (keyFn) => {
    const m = new Map();
    for (const j of measured) {
      const k = keyFn(j); if (!k) continue;
      const g = m.get(k) || { key: k, videos: 0, views: 0, likes: 0, comments: 0 };
      g.videos++; g.views += j.views || 0; g.likes += j.likes || 0; g.comments += j.comments_n || 0;
      m.set(k, g);
    }
    return [...m.values()].map((g) => ({ ...g, avg_views: Math.round(g.views / g.videos),
      engagement: g.views ? +(((g.likes + g.comments) / g.views) * 100).toFixed(2) : 0 })).sort((a, b) => b.avg_views - a.avg_views);
  };
  const byFormat = groups((j) => (j.series === "dreamtown" ? j.format : null));
  const bySeries = groups((j) => j.series);
  // By story / topic: parts of one story are added together.
  const byTopic = groups((j) => `${j.series === "whatiflabs" ? "🔬 " : ""}${root(j.meta.topic || j.meta.title)}`).slice(0, 20);

  const posts = db.prepare("SELECT * FROM posts ORDER BY published_at DESC LIMIT 300").all();
  const byPlatform = {};
  for (const p of posts) {
    const g = byPlatform[p.platform] || (byPlatform[p.platform] = { posts: 0, views: 0, likes: 0, comments: 0 });
    g.posts++; g.views += p.views; g.likes += p.likes; g.comments += p.comments;
  }
  // Best hour of day to post (local time is done in the browser; here UTC hour).
  const hours = {};
  for (const p of posts) {
    if (!p.published_at) continue;
    const h = new Date(p.published_at).getUTCHours();
    (hours[h] = hours[h] || []).push(p.views);
  }
  const byHourUtc = Object.entries(hours).map(([h, v]) => ({ hour: Number(h), posts: v.length, avg_views: Math.round(avg(v)) }));
  const followers = db.prepare("SELECT platform, account, day, followers, total_views FROM followers ORDER BY day").all();
  return { byFormat, bySeries, byTopic, byPlatform, byHourUtc, followers, posts };
}

// Which format should an "auto" Dream town slot make? Exploit the better one, keep testing the other.
export function chooseFormat(jobId) {
  const recent = db.prepare(`SELECT format, views FROM jobs WHERE series='dreamtown' AND meta IS NOT NULL
                             AND format IN ('cliffhanger','emotional') AND (? IS NULL OR id<>?) ORDER BY id DESC LIMIT 40`).all(jobId ?? null, jobId ?? null);
  const stat = (f) => { const v = recent.filter((r) => r.format === f && r.views != null).map((r) => r.views); return { n: v.length, avg: Math.round(avg(v)) }; };
  const s = { cliffhanger: stat("cliffhanger"), emotional: stat("emotional") };
  const last = recent[0]?.format;
  const other = (f) => (f === "emotional" ? "cliffhanger" : "emotional");
  const scores = `A/B stories: avg ${s.cliffhanger.avg} views (${s.cliffhanger.n} videos) · Emotional: avg ${s.emotional.avg} views (${s.emotional.n} videos)`;
  if (s.cliffhanger.n < 2 || s.emotional.n < 2) {
    const f = last ? other(last) : "cliffhanger";
    return { format: f, reason: `Not enough numbers yet, so taking turns: ${f}. ${scores}`, scores: s };
  }
  const best = s.cliffhanger.avg >= s.emotional.avg ? "cliffhanger" : "emotional";
  const lead = Math.max(s.cliffhanger.avg, s.emotional.avg) / Math.max(1, Math.min(s.cliffhanger.avg, s.emotional.avg));
  // Clear winner: make it 2 of every 3 times; close race: alternate.
  const lastTwo = recent.slice(0, 2).map((r) => r.format);
  let f, why;
  if (lead >= 1.3) {
    f = lastTwo[0] === best && lastTwo[1] === best ? other(best) : best;
    why = f === best ? `${best} gets ${lead.toFixed(1)}x more views, so making more of it` : `${best} is winning, but testing ${f} once every 3 videos`;
  } else {
    f = last ? other(last) : best;
    why = `Both formats perform about the same, so alternating`;
  }
  return { format: f, reason: `${why}. ${scores}`, scores: s };
}

// Full plan for a Dream town job without a topic: format + which story to continue + reasons.
export function dreamtownPlan(job) {
  let format = job.format && job.format !== "auto" ? job.format : null;
  let reasons = [];
  if (!format) { const c = chooseFormat(job.id); format = c.format; reasons.push(c.reason); }
  else reasons.push(`Format ${format} was set by you`);
  if (format !== "cliffhanger") {
    return { format, instruction: "Make a NEW 'We Live On/In A …' emotional episode. Pick a theme close to the best performers listed below.", reasons };
  }
  const done = db.prepare(`SELECT * FROM jobs WHERE series='dreamtown' AND meta IS NOT NULL AND id<>? ORDER BY id DESC LIMIT 60`).all(job.id ?? -1);
  const continued = new Set(done.map((r) => parse(r.meta)?.continues).filter(Boolean));
  const candidates = [];
  for (const r of done) {
    const m = parse(r.meta);
    if (!m?.choices || !["published", "scheduled"].includes(r.status) || continued.has(m.topic)) continue;
    const ageH = (Date.now() - new Date(r.publish_at || r.updated_at + "Z").getTime()) / 3.6e6;
    const v = votesFor(r.id);
    if (ageH >= 10 && v.A + v.B >= 3) candidates.push({ r, m, v, score: (r.views || 0) + 50 * (v.A + v.B) + 20 * (r.comments_n || 0) });
  }
  if (candidates.length) {
    candidates.sort((a, b) => b.score - a.score);
    const { m, v, r } = candidates[0];
    const win = v.A > v.B ? "A" : "B";
    reasons.push(`Continuing "${m.topic}" — the most watched story waiting for a next part (${r.views || 0} views, ${v.A + v.B} votes)` +
      (candidates.length > 1 ? `; ${candidates.length - 1} other stories also wait` : ""));
    reasons.push(`Votes: A ${v.A} / B ${v.B} → option ${win} wins: "${m.choices[win]}"`);
    return {
      format, reasons,
      instruction: `Make PART ${(m.part || 1) + 1} of "${m.topic}" (story so far: ${m.summary}). ` +
        `Viewers voted ${v.A} A / ${v.B} B, so option ${win} won: "${m.choices[win]}". ` +
        `Set meta.continues = "${m.topic}" and meta.part = ${(m.part || 1) + 1}.`,
    };
  }
  reasons.push("No story has enough votes for a next part yet, so starting a NEW story");
  return { format, instruction: "Make a NEW cliffhanger story (Part 1) with an A/B choice at the end. Use a theme like the best performers listed below.", reasons };
}

// What the next automatic video would be, for the dashboard (no side effects).
export function preview() {
  const d = dreamtownPlan({ id: null, format: "auto" });
  const top = insights().byTopic.slice(0, 3).map((t) => `${t.key} (${t.avg_views} avg views)`);
  return { dreamtown: d, top_topics: top };
}
