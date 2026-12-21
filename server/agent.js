// Runs one video job with the Claude Agent SDK (Claude Code as a library) inside the job folder.
import { query } from "@anthropic-ai/claude-agent-sdk";
import fs from "node:fs";
import path from "node:path";
import { db, getSetting, bool, updateJob, jobDir, log } from "./db.js";
import { reviewVideo } from "./review.js";
import { performanceNotes } from "./analytics.js";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const AGENT_DIR = path.join(ROOT, "agent");
const TOOLS = path.join(AGENT_DIR, "tools");

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d); else fs.copyFileSync(s, d);
  }
}

function parseMeta(row) { try { return JSON.parse(row.meta || "null"); } catch { return null; } }

// Votes per job, from comments the comment bot has read.
export function votesFor(jobId) {
  const rows = db.prepare(`SELECT vote, COUNT(DISTINCT author || platform) n FROM comments_done
                           WHERE job_id=? AND vote IN ('A','B') GROUP BY vote`).all(jobId);
  const v = { A: 0, B: 0 };
  for (const r of rows) v[r.vote] = r.n;
  return v;
}

// Decide what a Dream town job should make when no topic was given.
function dreamtownPlan(job) {
  let format = job.format && job.format !== "auto" ? job.format : null;
  const done = db.prepare(`SELECT * FROM jobs WHERE series='dreamtown' AND meta IS NOT NULL AND id<>?
                           ORDER BY id DESC LIMIT 40`).all(job.id);
  if (!format) {
    const last = done.find((r) => r.format === "cliffhanger" || r.format === "emotional");
    format = last && last.format === "emotional" ? "cliffhanger" : "emotional";
  }
  if (format !== "cliffhanger") return { format, instruction: "Make a NEW 'We Live On/In A …' emotional episode." };
  // Continue the oldest published cliffhanger with votes and no next part yet.
  const published = done.filter((r) => ["published", "scheduled"].includes(r.status) && parseMeta(r)?.choices);
  const continued = new Set(done.map((r) => parseMeta(r)?.continues).filter(Boolean));
  for (const r of published.slice().reverse()) {
    const m = parseMeta(r);
    if (continued.has(m.topic)) continue;
    const ageH = (Date.now() - new Date(r.publish_at || r.updated_at + "Z").getTime()) / 3.6e6;
    const v = votesFor(r.id);
    if (ageH >= 10 && v.A + v.B >= 3) {
      const win = v.A > v.B ? "A" : "B";
      return {
        format,
        instruction: `Make PART ${(m.part || 1) + 1} of "${m.topic}" (story so far: ${m.summary}). ` +
          `Viewers voted ${v.A} A / ${v.B} B, so option ${win} won: "${m.choices[win]}". ` +
          `Set meta.continues = "${m.topic}" and meta.part = ${(m.part || 1) + 1}.`,
      };
    }
  }
  return { format, instruction: "Make a NEW cliffhanger story (Part 1) with an A/B choice at the end." };
}

function alreadyMade(series) {
  return db.prepare(`SELECT meta FROM jobs WHERE series=? AND meta IS NOT NULL ORDER BY id DESC LIMIT 60`)
    .all(series).map((r) => parseMeta(r)).filter(Boolean).map((m) => `- ${m.topic}: ${m.summary || ""}`).join("\n");
}

export async function runJob(job, abortController) {
  const dir = jobDir(job.id);
  const proj = path.join(dir, "project");
  let format = job.format;
  let instruction = job.topic ? `Topic requested by the owner: "${job.topic}".` : "";
  if (job.series === "dreamtown" && !job.topic) ({ format, instruction } = dreamtownPlan(job));
  if (job.series === "dreamtown" && (!format || format === "auto")) format = "cliffhanger";
  if (job.series === "whatiflabs" && !job.topic) instruction = "Pick a fresh, surprising 'What if…?' topic with real science behind it.";
  updateJob(job.id, { format });

  const template = job.series === "whatiflabs" ? "whatiflabs" : `dreamtown-${format}`;
  fs.rmSync(proj, { recursive: true, force: true });
  copyDir(path.join(AGENT_DIR, "templates", template), proj);
  fs.mkdirSync(path.join(proj, "output"), { recursive: true });
  fs.mkdirSync(path.join(proj, "renders"), { recursive: true });

  const bible = fs.readFileSync(path.join(AGENT_DIR, "series", `${job.series}.md`), "utf8");
  const playbook = fs.readFileSync(path.join(AGENT_DIR, "PLAYBOOK.md"), "utf8");
  const prompt = [
    `Make one finished short video for the series below. Job #${job.id}. Your folder: ${proj}`,
    job.series === "dreamtown" ? `Format: ${format}.` : "",
    instruction,
    `\n## Series bible\n${bible}`,
    `\n## Already made by this studio (do not repeat)\n${alreadyMade(job.series) || "(none yet)"}`,
    performanceNotes(job.series) ? `\n## What the audience liked (real numbers)\n${performanceNotes(job.series)}` : "",
    `\nThe project is a copy of an earlier finished video of this series: study its index.html, ` +
      `compositions/story.html, assets/*.js and gen_audio.py first, then replace the story, voice, ` +
      `captions, music and scenes with the new ones. Its old SCRIPT.txt and caption-words.json ` +
      `are only examples. Build scripts in assets/ may contain old absolute paths: fix or replace them.`,
    `\nFollow the playbook work loop to the end and finish with output/final.mp4 and output/meta.json.`,
  ].filter(Boolean).join("\n");

  const logFile = path.join(dir, "agent.log");
  const out = fs.createWriteStream(logFile, { flags: "a" });
  const write = (s) => out.write(`[${new Date().toISOString().slice(11, 19)}] ${s}\n`);
  write(`START ${template} — ${instruction || job.topic}`);

  const budget = Number(getSetting("max_budget_usd")) || 8;
  let total = 0;
  let run = await agentRun({ prompt, proj, playbook, abortController, write, budget });
  total += run.cost;
  updateJob(job.id, { cost_usd: total, session_id: run.sessionId || null });

  const final = path.join(proj, "output", "final.mp4");
  const metaFile = path.join(proj, "output", "meta.json");
  const failed = path.join(proj, "output", "FAILED.txt");
  const done = () => fs.existsSync(final) && fs.statSync(final).size > 100000 && fs.existsSync(metaFile);

  // Quality gate: up to two fix rounds while budget remains.
  let review = null;
  for (let round = 1; round <= 2 && done() && bool("quality_review") && !abortController.signal.aborted; round++) {
    try {
      const meta = JSON.parse(fs.readFileSync(metaFile, "utf8"));
      const script = fs.existsSync(path.join(proj, "SCRIPT.txt")) ? fs.readFileSync(path.join(proj, "SCRIPT.txt"), "utf8") : "";
      review = await reviewVideo(final, meta, script);
      write(`REVIEW ${round}: ${review.pass ? "PASS" : "FAIL"} ${review.score}/10 ${review.issues.join(" | ")}`);
      updateJob(job.id, { review: JSON.stringify(review) });
      if (review.pass) break;
      const left = budget - total;
      if (left < 1.5 || !run.sessionId) { write("No budget left for fixes; keeping the video."); break; }
      run = await agentRun({
        prompt: `A strict reviewer watched output/final.mp4 and found these problems:\n- ${review.issues.join("\n- ")}\n\n` +
          `Fix every one of them in the project, run hf check, look at snapshots of the fixed moments, re-render, ` +
          `run finish.sh again to overwrite output/final.mp4, and update output/meta.json if the text needs it.`,
        proj, playbook, abortController, write, budget: left, resume: run.sessionId,
      });
      total += run.cost;
      updateJob(job.id, { cost_usd: total });
    } catch (e) { write(`Review error: ${e.message}`); break; }
  }
  out.end();

  if (done()) {
    const meta = JSON.parse(fs.readFileSync(metaFile, "utf8"));
    fs.copyFileSync(final, path.join(dir, "video.mp4"));
    return { ok: true, meta, cost: total, review };
  }
  const reason = fs.existsSync(failed) ? fs.readFileSync(failed, "utf8") : `Agent ended without a video (${run.result.slice(0, 300)})`;
  log("job", `#${job.id} failed: ${reason}`);
  return { ok: false, error: reason, cost: total };
}

async function agentRun({ prompt, proj, playbook, abortController, write, budget, resume }) {
  let cost = 0, result = "", sessionId = resume || null;
  const q = query({
    prompt,
    options: {
      cwd: proj,
      resume: resume || undefined,
      model: getSetting("model") || "claude-opus-5-5",
      effort: getSetting("effort") || "high",
      maxBudgetUsd: budget,
      maxTurns: 400,
      abortController,
      permissionMode: "bypassPermissions",
      allowDangerouslySkipPermissions: true,
      settingSources: ["user", "project"],
      disallowedTools: ["WebFetch", "WebSearch"],
      systemPrompt: { type: "preset", preset: "claude_code", append: playbook },
      // Clean environment: only what the agent needs, and only the owner's own API key.
      env: {
        HOME: process.env.HOME, USER: process.env.USER || "reelstudio", LANG: "C.UTF-8", TMPDIR: process.env.TMPDIR || "/tmp",
        ANTHROPIC_API_KEY: getSetting("anthropic_api_key"),
        PATH: `${TOOLS}:${path.join(ROOT, "venv", "bin")}:${process.env.PATH}`,
        RS_TOOLS: TOOLS,
        HF_VERSION: process.env.HF_VERSION || "0.10.59",
        KOKORO_DIR: process.env.KOKORO_DIR || path.join(ROOT, "models", "kokoro"),
        BASH_DEFAULT_TIMEOUT_MS: "600000",
        BASH_MAX_TIMEOUT_MS: "3000000",
      },
    },
  });
  for await (const msg of q) {
    if (msg.session_id) sessionId = msg.session_id;
    if (msg.type === "assistant") {
      for (const b of msg.message.content || []) {
        if (b.type === "text" && b.text.trim()) write(`🤖 ${b.text.trim().slice(0, 600)}`);
        if (b.type === "tool_use") {
          const i = b.input || {};
          write(`🔧 ${b.name} ${(i.command || i.file_path || i.pattern || i.skill || "").toString().slice(0, 300)}`);
        }
      }
    } else if (msg.type === "result") {
      cost = msg.total_cost_usd || 0;
      result = msg.subtype === "success" ? (msg.result || "") : msg.subtype;
      write(`RESULT ${msg.subtype} cost $${cost.toFixed(2)} turns ${msg.num_turns}`);
    }
  }
  return { cost, result, sessionId };
}
