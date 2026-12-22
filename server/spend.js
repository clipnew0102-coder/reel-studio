// Finance: every Claude call is recorded (tokens in/out/cache + cost), per job, per run, per step.
import { db } from "./db.js";

db.exec(`
CREATE TABLE IF NOT EXISTS spend (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id INTEGER, kind TEXT, run INTEGER, step INTEGER, model TEXT,
  input_tokens INTEGER DEFAULT 0, output_tokens INTEGER DEFAULT 0,
  cache_read INTEGER DEFAULT 0, cache_write INTEGER DEFAULT 0,
  cost_usd REAL DEFAULT 0, exact INTEGER DEFAULT 0, note TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS spend_job ON spend(job_id);
CREATE INDEX IF NOT EXISTS spend_day ON spend(created_at);
`);

// USD per million tokens: input, output, cache read, cache write (5 min).
const PRICES = {
  "claude-fable-5-2": [8, 40, 0.2, 10], "claude-opus-5-5": [4, 20, 0.2, 5], "claude-sonnet-5-5": [2, 10, 0.1, 2.5],
  "claude-haiku-5-5": [0.1, 0.5, 0.01, 0.125], "claude-opus-5": [5, 25, 0.5, 6.25], "claude-sonnet-5": [2, 10, 0.2, 2.5],
};
export function estimate(model, u = {}) {
  const key = Object.keys(PRICES).find((k) => String(model || "").startsWith(k)) || "claude-opus-5-5";
  const [i, o, cr, cw] = PRICES[key];
  return ((u.input_tokens || 0) * i + (u.output_tokens || 0) * o + (u.cache_read_input_tokens || 0) * cr + (u.cache_creation_input_tokens || 0) * cw) / 1e6;
}

const ins = db.prepare(`INSERT INTO spend(job_id,kind,run,step,model,input_tokens,output_tokens,cache_read,cache_write,cost_usd,exact,note)
  VALUES(@job_id,@kind,@run,@step,@model,@input_tokens,@output_tokens,@cache_read,@cache_write,@cost_usd,@exact,@note)`);
// One API call (a step). cost is an estimate from the price list unless given.
export function recordCall({ job_id = null, kind, run = null, step = null, model, usage = {}, note = "", cost }) {
  ins.run({ job_id, kind, run, step, model: model || "", input_tokens: usage.input_tokens || 0, output_tokens: usage.output_tokens || 0,
    cache_read: usage.cache_read_input_tokens || 0, cache_write: usage.cache_creation_input_tokens || 0,
    cost_usd: cost ?? estimate(model, usage), exact: cost != null ? 1 : 0, note: String(note).slice(0, 300) });
}
// End of an agent run: the SDK's exact total replaces the step estimates of that run.
export function recordRunTotal({ job_id, kind, run, model, cost, turns, subtype }) {
  db.prepare("UPDATE spend SET note = note || ' (est)' WHERE job_id=? AND run=? AND exact=0 AND kind<>'run'").run(job_id, run);
  ins.run({ job_id, kind: "run", run, step: null, model: model || "", input_tokens: 0, output_tokens: 0, cache_read: 0, cache_write: 0,
    cost_usd: cost, exact: 1, note: `${kind}: ${subtype}, ${turns} turns` });
}
// Money actually charged = exact run totals + single API calls (review, comments).
// A run that crashed before reporting its total still cost money: count its step estimates.
const CHARGED = `(kind='run' OR kind IN ('review','comments') OR (kind NOT IN ('run','review','comments') AND run IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM spend t WHERE t.kind='run' AND t.job_id=spend.job_id AND t.run=spend.run)))`;
export function jobSpent(jobId) {
  return db.prepare(`SELECT COALESCE(SUM(cost_usd),0) s FROM spend WHERE job_id=? AND ${CHARGED}`).get(jobId).s;
}
export function finance() {
  const sum = (where) => db.prepare(`SELECT COALESCE(SUM(cost_usd),0) s FROM spend WHERE ${CHARGED} AND ${where}`).get().s;
  const tiles = {
    today: sum("created_at >= date('now')"), d7: sum("created_at >= datetime('now','-7 days')"),
    d30: sum("created_at >= datetime('now','-30 days')"), all: sum("1=1"),
    wasted: db.prepare(`SELECT COALESCE(SUM(cost_usd),0) s FROM spend WHERE ${CHARGED} AND job_id IN (SELECT id FROM jobs WHERE status IN ('failed','rejected'))`).get().s,
  };
  const done = db.prepare(`SELECT j.id, (SELECT COALESCE(SUM(cost_usd),0) FROM spend WHERE job_id=j.id AND ${CHARGED}) c FROM jobs j
                           WHERE j.status IN ('review','approved','scheduled','published','ready_manual') AND EXISTS(SELECT 1 FROM spend WHERE job_id=j.id)`).all();
  tiles.avg_video = done.length ? done.reduce((a, b) => a + b.c, 0) / done.length : 0;
  tiles.videos_done = done.length;
  const daily = db.prepare(`SELECT date(created_at) day, kind, SUM(cost_usd) c FROM spend WHERE ${CHARGED} AND created_at >= datetime('now','-30 days')
                            GROUP BY day, kind ORDER BY day`).all();
  const byKind = db.prepare(`SELECT CASE WHEN kind='run' THEN substr(note,1,instr(note,':')-1) ELSE kind END k, COUNT(*) n, SUM(cost_usd) c FROM spend WHERE ${CHARGED} GROUP BY k`).all();
  const jobs = db.prepare(`SELECT j.id, j.series, j.format, j.status, j.meta, j.topic, j.error, j.created_at,
      (SELECT COALESCE(SUM(cost_usd),0) FROM spend WHERE job_id=j.id AND ${CHARGED}) cost,
      (SELECT COUNT(DISTINCT run) FROM spend WHERE job_id=j.id AND kind='run') runs,
      (SELECT COUNT(*) FROM spend WHERE job_id=j.id AND kind NOT IN ('run')) steps,
      (SELECT COALESCE(SUM(input_tokens),0) FROM spend WHERE job_id=j.id) tin,
      (SELECT COALESCE(SUM(output_tokens),0) FROM spend WHERE job_id=j.id) tout,
      (SELECT COALESCE(SUM(cache_read),0) FROM spend WHERE job_id=j.id) tcr,
      (SELECT COALESCE(SUM(cache_write),0) FROM spend WHERE job_id=j.id) tcw
    FROM jobs j WHERE EXISTS(SELECT 1 FROM spend WHERE job_id=j.id) ORDER BY j.id DESC LIMIT 100`).all()
    .map((j) => { let m = {}; try { m = JSON.parse(j.meta || "{}"); } catch {} return { ...j, meta: undefined, title: m.title || j.topic || "" }; });
  const comments = db.prepare("SELECT COUNT(*) n, COALESCE(SUM(cost_usd),0) c FROM spend WHERE kind='comments'").get();
  return { tiles, daily, byKind, jobs, comments };
}
export function jobSteps(jobId) {
  return db.prepare("SELECT * FROM spend WHERE job_id=? ORDER BY id").all(jobId);
}

// Jobs from before this table existed: keep their known cost so totals are right.
db.prepare(`INSERT INTO spend(job_id,kind,run,model,cost_usd,exact,note,created_at)
  SELECT id,'run',1,'',cost_usd,1,'build: recorded before step tracking',updated_at FROM jobs
  WHERE cost_usd > 0 AND NOT EXISTS (SELECT 1 FROM spend WHERE spend.job_id=jobs.id)`).run();
