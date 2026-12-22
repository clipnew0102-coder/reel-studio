// Reel Studio web server: dashboard + JSON API + background loops.
import express from "express";
import crypto from "node:crypto";
import fs from "node:fs";
import { execSync, exec } from "node:child_process";
import path from "node:path";
import { db, DATA_DIR, getSetting, setSetting, getJob, updateJob, createJob, jobDir, log } from "./db.js";
import { startLoops, currentJob, cancelJob, publishJob, continueJob, freeSlots } from "./worker.js";
import { runComments } from "./comments.js";
import { votesFor, makeThumb, preflight } from "./agent.js";
import { insights, preview } from "./brain.js";
import { finance, jobSteps, jobSpent } from "./spend.js";
import { syncAnalytics } from "./analytics.js";
import os from "node:os";
import { authUrl, exchangeCode } from "./publish/youtube.js";
import { zonedToUtc } from "./time.js";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

// ---------- password + sessions ----------
function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString("hex");
  return `${salt}:${crypto.scryptSync(pw, salt, 64).toString("hex")}`;
}
function checkPassword(pw) {
  const [salt, hash] = (getSetting("admin_hash") || ":").split(":");
  if (!salt) return false;
  const got = crypto.scryptSync(String(pw), salt, 64);
  return crypto.timingSafeEqual(got, Buffer.from(hash, "hex"));
}
if (process.argv[2] === "--set-password") {
  if (!process.argv[3] || process.argv[3].length < 8) { console.error("Password must be at least 8 characters"); process.exit(1); }
  setSetting("admin_hash", hashPassword(process.argv[3]));
  console.log("Admin password set.");
  process.exit(0);
}
let secret = getSetting("session_secret");
if (!secret) { secret = crypto.randomBytes(32).toString("hex"); setSetting("session_secret", secret); }
const sign = (v) => crypto.createHmac("sha256", secret).update(v).digest("hex");
function makeToken() { const exp = Date.now() + 30 * 864e5; return `${exp}.${sign(String(exp))}`; }
function validToken(t) {
  const [exp, sig] = String(t || "").split(".");
  return exp && sig && Number(exp) > Date.now() && sig.length === 64 &&
    crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(sign(exp)));
}
const cookie = (req, name) => (req.headers.cookie || "").split(/;\s*/).map((c) => c.split("=")).find(([k]) => k === name)?.[1];

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(ROOT, "public")));

const fails = new Map();
app.post("/api/login", (req, res) => {
  const ip = req.ip, f = fails.get(ip) || { n: 0, t: 0 };
  if (f.n >= 5 && Date.now() - f.t < 15 * 60000) return res.status(429).json({ error: "Too many tries, wait 15 minutes" });
  if (!checkPassword(req.body?.password || "")) { fails.set(ip, { n: f.n + 1, t: Date.now() }); return res.status(401).json({ error: "Wrong password" }); }
  fails.delete(ip);
  res.setHeader("Set-Cookie", `rs=${makeToken()}; HttpOnly; Path=/; Max-Age=${30 * 86400}; SameSite=Lax${req.secure ? "; Secure" : ""}`);
  res.json({ ok: true });
});
app.post("/api/logout", (req, res) => { res.setHeader("Set-Cookie", "rs=; Path=/; Max-Age=0"); res.json({ ok: true }); });

const auth = (req, res, next) => (validToken(cookie(req, "rs")) ? next() : res.status(401).json({ error: "login" }));
app.use(["/api", "/media", "/oauth"], (req, res, next) => (req.path === "/login" ? next() : auth(req, res, next)));

// ---------- state ----------
const SECRET_KEYS = ["anthropic_api_key", "zernio_api_key", "google_client_secret"];
const PLAIN_KEYS = ["model", "effort", "max_budget_usd", "comment_model", "timezone", "auto_publish", "auto_comments",
  "comment_interval_min", "lead_hours", "schedule", "whatiflabs_publish", "zernio_profile_id",
  "zernio_youtube_account", "zernio_instagram_account", "google_client_id", "quality_review", "max_attempts", "keep_days", "min_auto_score"];

function jobView(j) {
  let meta = null; try { meta = JSON.parse(j.meta || "null"); } catch {}
  let pub = null; try { pub = JSON.parse(j.publish_result || "null"); } catch {}
  let plan = null; try { plan = JSON.parse(j.plan || "null"); } catch {}
  const has_video = fs.existsSync(path.join(jobDir(j.id), "video.mp4"));
  const post = db.prepare("SELECT thumb, url FROM posts WHERE job_id=? ORDER BY platform='youtube' DESC LIMIT 1").get(j.id);
  return { ...j, meta, plan, publish_result: pub, has_video,
    thumb: has_video ? `/media/${j.id}.jpg` : post?.thumb || null, post_url: post?.url || null,
    votes: meta?.choices ? votesFor(j.id) : null };
}

app.get("/api/state", (req, res) => {
  const settings = {};
  for (const k of PLAIN_KEYS) settings[k] = getSetting(k);
  for (const k of SECRET_KEYS) { const v = getSetting(k); settings[k] = v ? `••••${v.slice(-4)}` : ""; }
  settings.youtube_connected = getSetting("google_refresh_key") ? (getSetting("youtube_channel_title") || "yes") : "";
  const jobs = db.prepare("SELECT * FROM jobs ORDER BY id DESC LIMIT 100").all().map(jobView);
  const spend = finance().tiles.d30;
  res.json({
    jobs, current: currentJob(), settings, spend_30d: spend,
    activity: db.prepare("SELECT * FROM activity ORDER BY id DESC LIMIT 60").all(),
    comments: db.prepare("SELECT * FROM comments_done ORDER BY created_at DESC LIMIT 60").all(),
  });
});

app.post("/api/settings", (req, res) => {
  for (const [k, v] of Object.entries(req.body || {})) {
    if (PLAIN_KEYS.includes(k)) setSetting(k, typeof v === "string" ? v.trim() : JSON.stringify(v));
    else if (SECRET_KEYS.includes(k) && v && !String(v).startsWith("••••")) setSetting(k, String(v).trim());
  }
  log("settings", "updated");
  res.json({ ok: true });
});
app.post("/api/password", (req, res) => {
  if (!checkPassword(req.body?.old || "")) return res.status(400).json({ error: "Old password is wrong" });
  if (String(req.body?.new || "").length < 8) return res.status(400).json({ error: "Min 8 characters" });
  setSetting("admin_hash", hashPassword(req.body.new));
  res.json({ ok: true });
});

// ---------- jobs ----------
const toUtc = (local) => {
  if (!local) return null;
  const [d, t] = String(local).split("T");
  return zonedToUtc(d, t.slice(0, 5), getSetting("timezone") || "Asia/Karachi").toISOString();
};
app.post("/api/jobs", (req, res) => {
  const { series, format, topic, publish_local } = req.body || {};
  if (!["dreamtown", "whatiflabs"].includes(series)) return res.status(400).json({ error: "series" });
  const id = createJob({ series, format: series === "dreamtown" ? format || "auto" : null,
    topic: String(topic || "").slice(0, 300), publish_at: toUtc(publish_local) });
  res.json({ id });
});
// A video made elsewhere, put into a free schedule slot: it is posted at that time and the
// studio does not make a new video for that slot.
app.get("/api/slots/free", (req, res) => res.json(freeSlots()));
app.post("/api/jobs/upload", express.raw({ type: () => true, limit: "300mb" }), (req, res) => {
  try {
    const m = JSON.parse(decodeURIComponent(String(req.get("x-meta") || "")));
    const slot = freeSlots().find((s) => s.key === m.slot);
    if (!slot) return res.status(400).json({ error: "Ye slot ab khaali nahi hai: page refresh kar ke doosra chuno" });
    if (!req.body?.length || req.body.length < 100000) return res.status(400).json({ error: "Video file nahi mili" });
    const title = String(m.title || "").trim();
    if (!title) return res.status(400).json({ error: "Title likho" });
    const meta = {
      topic: String(m.topic || title).slice(0, 200), title: title.slice(0, 100),
      description: String(m.description || title).slice(0, 5000),
      instagram_caption: String(m.instagram_caption || m.description || title).slice(0, 2200),
      tags: String(m.tags || "").split(",").map((t) => t.trim()).filter(Boolean).slice(0, 15),
      uploaded: true,
    };
    const r = db.prepare("INSERT INTO jobs(series,format,topic,status,publish_at,slot,meta) VALUES(?,?,?,?,?,?,?)")
      .run(slot.series, "upload", meta.topic, "approved", slot.at, slot.key, JSON.stringify(meta));
    const id = Number(r.lastInsertRowid);
    fs.mkdirSync(jobDir(id), { recursive: true });
    fs.writeFileSync(path.join(jobDir(id), "video.mp4"), req.body);
    makeThumb(id);
    log("job", `#${id} uploaded video "${meta.title}" for slot ${slot.key}`);
    res.json({ id, slot });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.post("/api/jobs/:id/:action", async (req, res) => {
  const j = getJob(req.params.id);
  if (!j) return res.status(404).json({ error: "not found" });
  const a = req.params.action;
  try {
    if (a === "approve") {
      if (!["review", "ready_manual", "failed"].includes(j.status) || !j.meta) return res.status(400).json({ error: "Not ready" });
      const publish_at = req.body?.publish_local ? toUtc(req.body.publish_local) : j.publish_at;
      updateJob(j.id, { status: "approved", publish_at, error: null });
    } else if (a === "publish_now") {
      updateJob(j.id, { publish_at: null });
      const r = await publishJob(getJob(j.id));
      if (r.manual) return res.status(400).json({ error: "WhatIfLabs is set to manual upload: download the video" });
    } else if (a === "reject") updateJob(j.id, { status: "rejected" });
    else if (a === "cancel") cancelJob(j.id);
    else if (a === "continue") continueJob(j.id);
    else if (a === "retry") updateJob(j.id, { status: "queued", error: null, meta: null, resume: 0, session_id: null });
    else if (a === "mark_published") updateJob(j.id, { status: "published" });
    else return res.status(400).json({ error: "action" });
    log("job", `#${j.id} ${a}`);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.get("/api/jobs/:id/log", (req, res) => {
  const f = path.join(jobDir(req.params.id), "agent.log");
  if (!fs.existsSync(f)) return res.set("X-Log-Size", "0").type("text").send("");
  const buf = fs.readFileSync(f);
  const from = Math.min(Number(req.query.from) || 0, buf.length);
  const start = req.query.from != null ? from : Math.max(0, buf.length - 60000);
  res.set("X-Log-Size", String(buf.length)).type("text").send(buf.subarray(start).toString("utf8"));
});

// Live progress of a job: the step it is on (read from its log), render %, chosen topic, plan.
const STAGES = [
  ["plan", "🧠 Plan + topic", 0, null],
  ["script", "✍️ Script", 6, /SCRIPT\.txt/],
  ["voice", "🎙️ Voice", 12, /tts\.py/],
  ["captions", "💬 Captions", 16, /align\.py|build_caps/],
  ["scenes", "🎬 Scenes (3D)", 22, /compositions\/|assets\/\S+\.js|story\.html/],
  ["music", "🎵 Music + SFX", 45, /gen_audio/],
  ["check", "🔍 Check", 50, /\bhf check/],
  ["look", "👀 Looking at frames", 55, /snap\.sh/],
  ["render", "🎞️ Render", 62, /\bhf render/],
  ["finish", "📦 Compress", 92, /finish\.sh/],
  ["review", "🧐 Quality review", 95, /^\S+ REVIEW/],
  ["fix", "🛠️ Fixing review problems + render again", 95, null],
];
function jobProgress(id) {
  const dir = jobDir(id), j = getJob(id);
  if (!j) return null;
  const logF = path.join(dir, "agent.log");
  const log = fs.existsSync(logF) ? fs.readFileSync(logF, "utf8") : "";
  const lines = log.split("\n").filter(Boolean);
  let stage = 0;
  for (const l of lines) {
    if (!/🔧|REVIEW/.test(l)) continue;
    STAGES.forEach(([, , , re], i) => { if (re && re.test(l) && i > stage) stage = i; });
  }
  // After a failed review the video is fixed and rendered again (can take 30+ min): show that, not "review".
  const lastReview = lines.map((l) => / REVIEW \d/.test(l)).lastIndexOf(true);
  const fixing = j.status === "running" && lastReview >= 0 && lines.slice(lastReview + 1).some((l) => l.includes("🔧"));
  if (fixing) stage = STAGES.length - 1;
  let pct = STAGES[stage][2], render = null;
  const rj = path.join(dir, "render.json");
  if (fs.existsSync(rj) && (stage === 8 || fixing)) {
    try {
      render = JSON.parse(fs.readFileSync(rj, "utf8"));
      const frac = render.total ? render.done / render.total : (render.pct || 0) / 100;
      pct = fixing ? Math.round(95 + 4 * Math.min(1, frac)) : Math.round(62 + 30 * Math.min(1, frac));
      const secs = render.t - render.started;
      render.fps = secs > 5 && render.done ? +(render.done / secs).toFixed(2) : null;
      render.eta_s = render.fps ? Math.round((render.total - render.done) / render.fps) : null;
    } catch {}
  }
  if (["review", "approved", "scheduled", "published", "ready_manual"].includes(j.status)) { stage = STAGES.length; pct = 100; }
  let idea = null; try { idea = JSON.parse(fs.readFileSync(path.join(dir, "project", "output", "idea.json"), "utf8")); } catch {}
  let plan = null; try { plan = JSON.parse(j.plan || "null"); } catch {}
  const first = lines[0]?.match(/^\[(\d\d:\d\d:\d\d)\]/)?.[1];
  return {
    id, status: j.status, stage, stages: STAGES.map(([k, label]) => ({ k, label })), pct, render, idea, plan,
    started: j.updated_at, first_log: first || null, cost: j.cost_usd, tail: lines.slice(-8),
    steps: lines.filter((l) => l.includes("🔧")).length,
  };
}
app.get("/api/jobs/:id/progress", (req, res) => {
  const p = jobProgress(Number(req.params.id));
  p ? res.json(p) : res.status(404).json({ error: "not found" });
});

// Finance: every run, step and token.
app.get("/api/finance", (req, res) => res.json({ ...finance(), budget: Number(getSetting("max_budget_usd")) || 2, model: getSetting("model") }));
app.get("/api/finance/job/:id", (req, res) => res.json(jobSteps(Number(req.params.id))));

// Stats for the graphs + what the brain will do next.
app.get("/api/stats", (req, res) => {
  const ins = insights();
  const jobs = db.prepare("SELECT id, series, format, meta, views, likes, comments_n, status FROM jobs WHERE meta IS NOT NULL ORDER BY id DESC LIMIT 200").all()
    .map((j) => { let m = {}; try { m = JSON.parse(j.meta); } catch {} return { id: j.id, series: j.series, format: j.format, status: j.status,
      title: m.title, topic: m.topic, views: j.views, likes: j.likes, comments: j.comments_n, votes: m.choices ? votesFor(j.id) : null }; });
  res.json({ ...ins, jobs, next: preview() });
});
app.post("/api/analytics/sync", async (req, res) => {
  try { res.json({ updated: await syncAnalytics() }); } catch (e) { res.status(500).json({ error: e.message }); }
});

// Comments grouped by video.
app.get("/api/comments", (req, res) => {
  const rows = db.prepare("SELECT * FROM comments_done ORDER BY created_at DESC LIMIT 1500").all();
  const groups = new Map();
  for (const c of rows) {
    const k = c.job_id || 0;
    if (!groups.has(k)) groups.set(k, { job_id: c.job_id, comments: [], replied: 0, removed: 0, votes: { A: 0, B: 0 }, latest: c.created_at });
    const g = groups.get(k);
    if (g.comments.length < 100) g.comments.push(c);
    if (c.action === "reply") g.replied++;
    if (c.action === "remove") g.removed++;
    if (c.vote === "A" || c.vote === "B") g.votes[c.vote]++;
  }
  const out = [...groups.values()].map((g) => {
    const j = g.job_id ? getJob(g.job_id) : null;
    let m = {}; try { m = JSON.parse(j?.meta || "{}"); } catch {}
    const v = j ? jobView(j) : null;
    return { ...g, title: m.title || (g.job_id ? `#${g.job_id}` : "Other posts"), series: j?.series || "", thumb: v?.thumb || null, url: v?.post_url || null };
  });
  res.json(out);
});

// Server hardware: CPU, RAM, disk, load — sampled every 15 s, last 2 hours kept.
let cpuPrev = os.cpus().map((c) => c.times);
const sysHist = [];
function sampleSys() {
  const now = os.cpus().map((c) => c.times);
  let idle = 0, total = 0;
  now.forEach((t, i) => {
    const p = cpuPrev[i] || t;
    const d = (k) => t[k] - p[k];
    const tot = d("user") + d("nice") + d("sys") + d("idle") + d("irq");
    total += tot; idle += d("idle");
  });
  cpuPrev = now;
  const mi = {};
  try { for (const l of fs.readFileSync("/proc/meminfo", "utf8").split("\n")) { const [k, v] = l.split(":"); if (v) mi[k] = parseInt(v) * 1024; } } catch {}
  const memTotal = mi.MemTotal || os.totalmem(), memAvail = mi.MemAvailable || os.freemem();
  sysHist.push({ t: Date.now(), cpu: total ? Math.round(100 * (1 - idle / total)) : 0, mem: Math.round(100 * (1 - memAvail / memTotal)),
    swap: mi.SwapTotal ? Math.round(100 * (1 - (mi.SwapFree || 0) / mi.SwapTotal)) : 0, load: +os.loadavg()[0].toFixed(2) });
  while (sysHist.length > 480) sysHist.shift();
}
setInterval(sampleSys, 15000); setTimeout(sampleSys, 1000);
app.get("/api/system", (req, res) => {
  const mi = {};
  try { for (const l of fs.readFileSync("/proc/meminfo", "utf8").split("\n")) { const [k, v] = l.split(":"); if (v) mi[k] = parseInt(v) * 1024; } } catch {}
  let disk = {};
  try { const st = fs.statfsSync(DATA_DIR); disk = { total: st.blocks * st.bsize, free: st.bavail * st.bsize }; } catch {}
  const cpus = os.cpus();
  const last = sysHist.slice(-20);
  const running = currentJob();
  const prog = running ? jobProgress(running) : null;
  const advice = [];
  const avgCpu = last.length ? last.reduce((a, b) => a + b.cpu, 0) / last.length : 0;
  const memAvail = mi.MemAvailable || os.freemem(), memTotal = mi.MemTotal || os.totalmem();
  if (running && avgCpu > 85) advice.push(`CPU is ${Math.round(avgCpu)}% busy while making a video: more CPU cores = faster renders.`);
  if (prog?.render?.fps && prog.render.fps < 0.6) advice.push(`Render speed ${prog.render.fps} frames/s (a 40 s reel needs ~${Math.round(1200 / prog.render.fps / 60)} min). 4+ cores would roughly halve it.`);
  if (memAvail < 350e6) advice.push("RAM is almost full: upgrade to 4 GB (renders and voice can crash).");
  if (mi.SwapTotal && (mi.SwapTotal - (mi.SwapFree || 0)) > 600e6) advice.push("A lot of swap is used: the server is short of RAM, upgrade to 4 GB.");
  if (disk.free && disk.free < 8e9) advice.push("Disk space is low: lower 'Purani videos kitne din rakhe' or add disk.");
  if (!advice.length) advice.push(running ? "Hardware is keeping up fine." : "Server is idle and healthy.");
  res.json({
    cpu: { model: cpus[0]?.model || "?", cores: cpus.length, load: os.loadavg().map((x) => +x.toFixed(2)) },
    mem: { total: memTotal, available: memAvail, swap_total: mi.SwapTotal || 0, swap_free: mi.SwapFree || 0 },
    disk, uptime_s: os.uptime(), os: `${os.type()} ${os.release()}`, hostname: os.hostname(),
    history: sysHist, running, render: prog?.render || null, advice,
  });
});
app.get("/media/:id.jpg", (req, res) => {
  const id = Number(req.params.id), t = path.join(jobDir(id), "thumb.jpg");
  if (!fs.existsSync(t) && fs.existsSync(path.join(jobDir(id), "video.mp4"))) makeThumb(id);
  if (!fs.existsSync(t)) return res.status(404).end();
  res.set("Cache-Control", "max-age=3600").sendFile(t);
});
app.get("/media/:id.mp4", (req, res) => {
  const f = path.join(jobDir(Number(req.params.id)), "video.mp4");
  if (!fs.existsSync(f)) return res.status(404).end();
  if (req.query.dl) res.attachment(`reel-${req.params.id}.mp4`);
  res.sendFile(f);
});
// System health: everything the video agent needs on this server.
// The Python check can take a while on a cold small server, so it runs in the background
// and its last result is remembered instead of blocking the page.
let pyOk = null, pyErr = null, pyRunning = false, pyAt = Date.now();
function checkPython() {
  if (pyRunning) return; pyRunning = true;
  // A real voice test (not just an import): this is what failed on AlmaLinux 8 before.
  preflight(DATA_DIR).then((err) => { pyOk = !err; pyErr = err; pyRunning = false; })
    .catch((e) => { pyOk = false; pyErr = String(e); pyRunning = false; });
}
checkPython();
const nonEmptyDir = (d) => { try { return fs.readdirSync(d).length > 0; } catch { return false; } };
app.get("/api/health", (req, res) => {
  const sh = (cmd) => { try { return execSync(cmd, { stdio: ["ignore", "pipe", "ignore"], timeout: 20000 }).toString().trim(); } catch { return ""; } };
  if (pyOk !== true && Date.now() - pyAt > 300000) { pyAt = Date.now(); checkPython(); }
  const home = process.env.HOME || "";
  const kok = process.env.KOKORO_DIR || path.join(ROOT, "models", "kokoro");
  const checks = {
    ffmpeg: !!sh("ffmpeg -version | head -1"),
    python_voice: pyOk === null ? "checking" : pyOk,
    voice_model: fs.existsSync(path.join(kok, "kokoro-v1.0.onnx")),
    chrome: nonEmptyDir(path.join(home, ".cache", "hyperframes")) || nonEmptyDir(path.join(home, ".cache", "puppeteer")),
    hyperframes_skills: fs.existsSync(path.join(home, ".claude", "skills", "hyperframes", "SKILL.md")),
    claude_key: !!getSetting("anthropic_api_key"),
    zernio_key: !!getSetting("zernio_api_key"),
    zernio_accounts: !!(getSetting("zernio_youtube_account") || getSetting("zernio_instagram_account")),
  };
  const disk = sh(`df -h ${DATA_DIR} | tail -1`).split(/\s+/);
  res.json({ checks, voice_error: pyOk === false ? pyErr : null, disk_free: disk[3] || "?", disk_used: disk[4] || "?" });
});
app.post("/api/comments/run", async (req, res) => res.json(await runComments({ force: true })));

// ---------- optional WhatIfLabs YouTube connection ----------
const redirectUri = (req) => `${req.protocol}://${req.get("host")}/oauth/google/callback`;
app.get("/oauth/google/start", (req, res) => {
  const state = crypto.randomBytes(12).toString("hex");
  setSetting("oauth_state", state);
  res.redirect(authUrl(redirectUri(req), state));
});
app.get("/oauth/google/callback", async (req, res) => {
  try {
    if (req.query.state !== getSetting("oauth_state")) throw new Error("bad state");
    await exchangeCode(String(req.query.code), redirectUri(req));
    setSetting("whatiflabs_publish", "youtube_api");
    res.redirect("/#settings");
  } catch (e) { res.status(400).send(`YouTube connection failed: ${String(e.message).replace(/[<>]/g, "")}`); }
});

const PORT = Number(process.env.PORT || 8080);
app.listen(PORT, process.env.HOST || "127.0.0.1", () => {
  console.log(`Reel Studio on http://${process.env.HOST || "127.0.0.1"}:${PORT} (data: ${DATA_DIR})`);
  startLoops();
});
