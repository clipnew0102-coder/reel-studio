// Background loops: make queued videos (one at a time), create scheduled jobs, publish, comments.
import path from "node:path";
import fs from "node:fs";
import { db, getSetting, bool, updateJob, getJob, createJob, jobDir, log } from "./db.js";
import { runJob } from "./agent.js";
import { publishDreamtown } from "./publish/zernio.js";
import { uploadToYouTube } from "./publish/youtube.js";
import { runComments } from "./comments.js";
import { syncAnalytics } from "./analytics.js";
import { zonedToUtc, localDay } from "./time.js";

let current = null; // { id, abort }
export const currentJob = () => current?.id ?? null;

export function cancelJob(id) {
  if (current?.id === Number(id)) current.abort.abort();
  updateJob(id, { status: "rejected", error: "Cancelled" });
}

// A failed video is tried again automatically (fresh start), up to max_attempts.
function failOrRetry(id, error) {
  const j = getJob(id);
  const attempts = (j.attempts || 0) + 1;
  const max = Number(getSetting("max_attempts")) || 2;
  const fatal = /invalid api key|credit balance|authentication|budget|server setup|broken on server|glibc/i.test(error);
  if (attempts < max && !fatal && j.status !== "rejected") {
    updateJob(id, { status: "queued", resume: 0, attempts, error: `Retry ${attempts}: ${error}`.slice(0, 1000) });
    log("job", `#${id} failed, trying again (${attempts}/${max - 1}): ${error.slice(0, 200)}`);
  } else {
    updateJob(id, { status: "failed", resume: 0, attempts, error: error.slice(0, 1000) });
    log("alert", `#${id} FAILED${j.slot ? " for slot " + j.slot : ""}: ${error.slice(0, 300)}`);
  }
}

// Disk hygiene: drop render folders 2 days after a video is done, video files after keep_days.
function cleanup() {
  const keep = Number(getSetting("keep_days")) || 14;
  for (const j of db.prepare("SELECT id, status, updated_at FROM jobs WHERE status IN ('published','rejected','failed','scheduled','ready_manual','review')").all()) {
    const age = (Date.now() - new Date(j.updated_at + "Z").getTime()) / 864e5;
    const dir = jobDir(j.id);
    if (age > 2 && j.status !== "review") fs.rmSync(path.join(dir, "project"), { recursive: true, force: true });
    if (age > keep && ["published", "rejected", "failed"].includes(j.status)) fs.rmSync(path.join(dir, "video.mp4"), { force: true });
  }
}

async function workLoop() {
  if (current) return;
  const job = db.prepare("SELECT * FROM jobs WHERE status='queued' ORDER BY COALESCE(publish_at,'9999'), id LIMIT 1").get();
  if (!job) return;
  if (!getSetting("anthropic_api_key")) return; // wait for the key
  const abort = new AbortController();
  current = { id: job.id, abort };
  updateJob(job.id, { status: "running", error: null });
  log("job", `#${job.id} started`);
  try {
    const r = await runJob(job, abort);
    if (getJob(job.id).status === "rejected") return; // cancelled meanwhile
    if (r.ok) {
      // Auto publish only a video the reviewer passed with a good score; a weak one waits for the owner.
      // 0 (default) = post whatever the score; above 0 = hold videos scored lower than that for Approve.
      const minScore = Number(getSetting("min_auto_score")) || 0;
      const weak = minScore > 0 && r.review && r.review.score < minScore;
      const auto = bool("auto_publish") && !weak;
      updateJob(job.id, { status: auto ? "approved" : "review", meta: JSON.stringify(r.meta), cost_usd: r.cost, resume: 0 });
      log("job", `#${job.id} ready: ${r.meta.title} ($${r.cost.toFixed(2)})${r.review ? ` — quality ${r.review.score}/10` : ""}`);
      if (weak && bool("auto_publish")) log("alert", `#${job.id} NOT posted automatically: quality ${r.review.score}/10 is below ${minScore}. Check it in Videos: Approve, or ↻ Dobara.`);
    } else {
      failOrRetry(job.id, r.error);
    }
  } catch (e) {
    failOrRetry(job.id, String(e.message || e));
  } finally {
    current = null;
  }
}

// "Continue": run a stopped video again from where it stopped, with the money it has left.
export function continueJob(id) {
  const j = getJob(id);
  if (!j || !["failed", "rejected"].includes(j.status)) throw new Error("Only a stopped or failed video can be continued");
  if (!fs.existsSync(path.join(jobDir(id), "project", "SCRIPT.txt"))) throw new Error("Its work folder is gone (older than 2 days): use Dobara banao");
  updateJob(id, { status: "queued", resume: 1, error: null });
  log("job", `#${id} will continue where it stopped`);
}

export async function publishJob(job) {
  const meta = JSON.parse(job.meta);
  const file = path.join(jobDir(job.id), "video.mp4");
  if (!fs.existsSync(file)) throw new Error("video file missing");
  let result;
  if (job.series === "dreamtown") result = await publishDreamtown(job, meta, file);
  else if (getSetting("whatiflabs_publish") === "youtube_api" && getSetting("google_refresh_key")) result = await uploadToYouTube(job, meta, file);
  else return { manual: true };
  const live = result.when === "now";
  updateJob(job.id, { status: live ? "published" : "scheduled", publish_result: JSON.stringify(result) });
  log("publish", `#${job.id} ${live ? "published" : "scheduled for " + result.when}: ${meta.title}`);
  return result;
}

async function publishLoop() {
  // Approved jobs: hand to the platform right away (it schedules for publish_at itself).
  const jobs = db.prepare("SELECT * FROM jobs WHERE status='approved'").all();
  for (const job of jobs) {
    try {
      const r = await publishJob(job);
      if (r.manual) updateJob(job.id, { status: "ready_manual" });
    } catch (e) {
      updateJob(job.id, { status: "failed", error: "Publish: " + e.message });
      log("publish", `#${job.id} failed: ${e.message}`);
    }
  }
  // Scheduled posts whose time has passed count as published.
  db.prepare("UPDATE jobs SET status='published' WHERE status='scheduled' AND publish_at < ?").run(new Date().toISOString());
}

// Upcoming schedule slots (next 3 days) that have no video yet: a ready video can be put in one.
export function freeSlots() {
  const tz = getSetting("timezone") || "Asia/Karachi";
  let slots = [];
  try { slots = JSON.parse(getSetting("schedule")); } catch {}
  const out = [];
  for (const dayOffset of [0, 1, 2, 3]) {
    const day = localDay(new Date(Date.now() + dayOffset * 864e5), tz);
    for (const s of slots) {
      if (!s.enabled || !/^\d\d:\d\d$/.test(s.time)) continue;
      const at = zonedToUtc(day, s.time, tz);
      if (at.getTime() < Date.now() + 30 * 60000) continue;
      const key = `${day} ${s.time} ${s.series}`;
      if (db.prepare("SELECT 1 FROM jobs WHERE slot=?").get(key)) continue;
      out.push({ key, at: at.toISOString(), day, time: s.time, series: s.series, format: s.format || "auto" });
    }
  }
  return out.sort((a, b) => a.at.localeCompare(b.at));
}

function scheduleLoop() {
  const tz = getSetting("timezone") || "Asia/Karachi";
  let slots = [];
  try { slots = JSON.parse(getSetting("schedule")); } catch {}
  const lead = Number(getSetting("lead_hours")) || 3;
  const now = Date.now();
  for (const dayOffset of [0, 1]) {
    const day = localDay(new Date(now + dayOffset * 864e5), tz);
    for (const s of slots) {
      if (!s.enabled || !/^\d\d:\d\d$/.test(s.time)) continue;
      const at = zonedToUtc(day, s.time, tz);
      const startAt = at.getTime() - lead * 3.6e6;
      const key = `${day} ${s.time} ${s.series}`;
      if (now >= startAt && now < at.getTime() - 20 * 60000) {
        const exists = db.prepare("SELECT 1 FROM jobs WHERE slot=?").get(key);
        if (!exists) createJob({ series: s.series, format: s.format || null, topic: s.topic || "", publish_at: at.toISOString(), slot: key });
      }
    }
  }
}

export function startLoops() {
  const safe = (fn, name) => async () => { try { await fn(); } catch (e) { log("error", `${name}: ${e.message}`); } };
  setInterval(safe(workLoop, "work"), 15000);
  setInterval(safe(publishLoop, "publish"), 60000);
  setInterval(safe(scheduleLoop, "schedule"), 60000);
  let lastComments = 0;
  setInterval(safe(async () => {
    const every = (Number(getSetting("comment_interval_min")) || 10) * 60000;
    if (Date.now() - lastComments < every) return;
    lastComments = Date.now();
    await runComments();
  }, "comments"), 60000);
  setInterval(safe(syncAnalytics, "analytics"), 6 * 3.6e6);
  setTimeout(safe(syncAnalytics, "analytics"), 60000);
  setInterval(safe(cleanup, "cleanup"), 6 * 3.6e6);
  // Jobs that were running when the server stopped continue where they stopped (work is kept on disk).
  for (const j of db.prepare("SELECT id FROM jobs WHERE status='running'").all()) {
    updateJob(j.id, { status: "queued", resume: 1 });
    log("job", `#${j.id} was interrupted by a restart: it will continue where it stopped`);
  }
}
