// Reel Studio web server: dashboard + JSON API + background loops.
import express from "express";
import crypto from "node:crypto";
import fs from "node:fs";
import { execSync, exec } from "node:child_process";
import path from "node:path";
import { db, DATA_DIR, getSetting, setSetting, getJob, updateJob, createJob, jobDir, log } from "./db.js";
import { startLoops, currentJob, cancelJob, publishJob } from "./worker.js";
import { runComments } from "./comments.js";
import { votesFor } from "./agent.js";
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
  "zernio_youtube_account", "zernio_instagram_account", "google_client_id", "quality_review", "max_attempts", "keep_days"];

function jobView(j) {
  let meta = null; try { meta = JSON.parse(j.meta || "null"); } catch {}
  let pub = null; try { pub = JSON.parse(j.publish_result || "null"); } catch {}
  return { ...j, meta, publish_result: pub, has_video: fs.existsSync(path.join(jobDir(j.id), "video.mp4")),
    votes: meta?.choices ? votesFor(j.id) : null };
}

app.get("/api/state", (req, res) => {
  const settings = {};
  for (const k of PLAIN_KEYS) settings[k] = getSetting(k);
  for (const k of SECRET_KEYS) { const v = getSetting(k); settings[k] = v ? `••••${v.slice(-4)}` : ""; }
  settings.youtube_connected = getSetting("google_refresh_key") ? (getSetting("youtube_channel_title") || "yes") : "";
  const jobs = db.prepare("SELECT * FROM jobs ORDER BY id DESC LIMIT 100").all().map(jobView);
  const spend = db.prepare("SELECT COALESCE(SUM(cost_usd),0) s FROM jobs WHERE created_at >= datetime('now','-30 days')").get().s;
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
    else if (a === "retry") updateJob(j.id, { status: "queued", error: null, meta: null });
    else if (a === "mark_published") updateJob(j.id, { status: "published" });
    else return res.status(400).json({ error: "action" });
    log("job", `#${j.id} ${a}`);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.get("/api/jobs/:id/log", (req, res) => {
  const f = path.join(jobDir(req.params.id), "agent.log");
  if (!fs.existsSync(f)) return res.type("text").send("");
  const s = fs.readFileSync(f, "utf8");
  res.type("text").send(s.slice(-20000));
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
let pyOk = null, pyRunning = false;
function checkPython() {
  if (pyRunning) return; pyRunning = true;
  exec(`${path.join(ROOT, "venv", "bin", "python")} -c "import kokoro_onnx, faster_whisper"`, { timeout: 180000 },
    (err) => { pyOk = !err; pyRunning = false; });
}
checkPython();
const nonEmptyDir = (d) => { try { return fs.readdirSync(d).length > 0; } catch { return false; } };
app.get("/api/health", (req, res) => {
  const sh = (cmd) => { try { return execSync(cmd, { stdio: ["ignore", "pipe", "ignore"], timeout: 20000 }).toString().trim(); } catch { return ""; } };
  if (pyOk !== true) checkPython();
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
  res.json({ checks, disk_free: disk[3] || "?", disk_used: disk[4] || "?" });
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
