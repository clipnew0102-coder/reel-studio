// SQLite storage: settings, jobs (videos), handled comments, activity log.
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

export const DATA_DIR = process.env.DATA_DIR || path.resolve("data");
fs.mkdirSync(path.join(DATA_DIR, "jobs"), { recursive: true });

export const db = new Database(path.join(DATA_DIR, "studio.db"));
db.pragma("journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  series TEXT NOT NULL,            -- dreamtown | whatiflabs
  format TEXT,                     -- cliffhanger | emotional | auto | null
  topic TEXT,                      -- requested topic (may be empty = agent picks)
  status TEXT NOT NULL,            -- queued | running | review | approved | scheduled | published | failed | rejected
  publish_at TEXT,                 -- ISO UTC when it should go live (null = when approved)
  slot TEXT,                       -- "YYYY-MM-DD HH:MM" local slot key that created it
  meta TEXT,                       -- output/meta.json content
  cost_usd REAL DEFAULT 0,
  error TEXT,
  publish_result TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS comments_done (
  comment_id TEXT PRIMARY KEY,
  platform TEXT, post_id TEXT, author TEXT, text TEXT,
  action TEXT, reply TEXT, vote TEXT, job_id INTEGER,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS activity (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT, message TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
`);

// Migrations for newer columns.
db.exec(`
CREATE TABLE IF NOT EXISTS posts (
  key TEXT PRIMARY KEY,            -- platform:platformPostId
  platform TEXT, post_id TEXT, url TEXT, job_id INTEGER, series TEXT,
  title TEXT, published_at TEXT, thumb TEXT,
  views INTEGER DEFAULT 0, likes INTEGER DEFAULT 0, comments INTEGER DEFAULT 0, shares INTEGER DEFAULT 0,
  avg_watch_ms INTEGER, skip_rate REAL, duration_s INTEGER,
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS followers (
  platform TEXT, account TEXT, day TEXT, followers INTEGER, total_views INTEGER,
  PRIMARY KEY (platform, account, day)
);
`);
for (const col of ["attempts INTEGER DEFAULT 0", "views INTEGER", "likes INTEGER", "review TEXT", "session_id TEXT", "plan TEXT", "comments_n INTEGER", "resume INTEGER DEFAULT 0"]) {
  try { db.exec(`ALTER TABLE jobs ADD COLUMN ${col}`); } catch {}
}

const DEFAULTS = {
  model: "claude-opus-5-5",
  effort: "medium",
  max_budget_usd: "2",
  comment_model: "claude-opus-5-5",
  timezone: "Asia/Karachi",
  auto_publish: "0",            // 1 = publish without waiting for Approve
  auto_comments: "0",           // 1 = reply to / moderate every new comment automatically
  comment_interval_min: "10",
  lead_hours: "3",
  quality_review: "1",          // 1 = a second Claude checks frames of every video and gets problems fixed
  min_auto_score: "7",          // auto publish only videos the reviewer scored at least this (else wait for Approve)
  max_attempts: "2",            // automatic retries when a video fails
  keep_days: "14",              // delete old video files after this many days              // start making a scheduled video this many hours before its slot
  schedule: JSON.stringify([
    { series: "dreamtown", format: "auto", time: "13:00", enabled: false },
    { series: "dreamtown", format: "auto", time: "19:00", enabled: false },
    { series: "whatiflabs", format: null, time: "17:00", enabled: false },
  ]),
  whatiflabs_publish: "manual", // manual (download) | youtube_api
  zernio_profile_id: "",
  zernio_youtube_account: "",
  zernio_instagram_account: "",
};

export function getSetting(key) {
  const row = db.prepare("SELECT value FROM settings WHERE key=?").get(key);
  if (row) return row.value;
  if (key.endsWith("_key") || key.startsWith("secret_")) return process.env[key.toUpperCase()] || "";
  return DEFAULTS[key] ?? "";
}
export function setSetting(key, value) {
  db.prepare("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value")
    .run(key, String(value ?? ""));
}
export const bool = (k) => getSetting(k) === "1";

export function log(kind, message) {
  db.prepare("INSERT INTO activity(kind,message) VALUES(?,?)").run(kind, String(message).slice(0, 2000));
  console.log(`[${kind}] ${message}`);
}

export function getJob(id) { return db.prepare("SELECT * FROM jobs WHERE id=?").get(id); }
export function updateJob(id, fields) {
  const keys = Object.keys(fields);
  if (!keys.length) return;
  db.prepare(`UPDATE jobs SET ${keys.map((k) => `${k}=@${k}`).join(",")}, updated_at=datetime('now') WHERE id=@id`)
    .run({ ...fields, id });
}
export function createJob({ series, format = null, topic = "", publish_at = null, slot = null }) {
  const r = db.prepare("INSERT INTO jobs(series,format,topic,status,publish_at,slot) VALUES(?,?,?,?,?,?)")
    .run(series, format, topic, "queued", publish_at, slot);
  log("job", `#${r.lastInsertRowid} queued: ${series}${format ? "/" + format : ""} ${topic || "(agent picks topic)"}`);
  return r.lastInsertRowid;
}
export function jobDir(id) { return path.join(DATA_DIR, "jobs", String(id)); }

// First start: import the reels that were made before this system, so votes and parts continue.
if (!db.prepare("SELECT COUNT(*) n FROM jobs").get().n) {
  const seedFile = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..", "agent", "seed.json");
  if (fs.existsSync(seedFile)) {
    const ins = db.prepare("INSERT INTO jobs(series,format,topic,status,publish_at,meta) VALUES('dreamtown',?,?,'published',?,?)");
    for (const r of JSON.parse(fs.readFileSync(seedFile, "utf8"))) ins.run(r.format, r.meta.topic, r.publish_at, JSON.stringify(r.meta));
  }
}
