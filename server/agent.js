// Runs one video job with the Claude Agent SDK (Claude Code as a library) inside the job folder.
import { query } from "@anthropic-ai/claude-agent-sdk";
import fs from "node:fs";
import path from "node:path";
import { db, getSetting, bool, updateJob, jobDir, log } from "./db.js";
import { reviewVideo } from "./review.js";
import { performanceNotes } from "./analytics.js";
import { dreamtownPlan, votesFor } from "./brain.js";
import { recordCall, recordRunTotal, jobSpent, estimate } from "./spend.js";
import { execFileSync, execFile } from "node:child_process";
import { promisify } from "node:util";
const execFileP = promisify(execFile);
export { votesFor };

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

function alreadyMade(series) {
  return db.prepare(`SELECT meta FROM jobs WHERE series=? AND meta IS NOT NULL ORDER BY id DESC LIMIT 60`)
    .all(series).map((r) => parseMeta(r)).filter(Boolean).map((m) => `- ${m.topic}: ${m.summary || ""}`).join("\n");
}

export async function runJob(job, abortController) {
  const dir = jobDir(job.id);
  const proj = path.join(dir, "project");
  // Continue after a restart / stop: keep the folder, the plan and the log, and go on from there.
  const resuming = !!job.resume && fs.existsSync(path.join(proj, "SCRIPT.txt"));
  let format = job.format;
  let instruction = job.topic ? `Topic requested by the owner: "${job.topic}".` : "";
  let reasons = job.topic ? [`Topic "${job.topic}" was given by you`] : [];
  if (resuming) {
    try { ({ format, instruction } = { format: job.format, instruction: "", ...JSON.parse(job.plan || "{}") }); } catch {}
    reasons = [];
  } else {
    if (job.series === "dreamtown" && !job.topic) ({ format, instruction, reasons } = dreamtownPlan(job));
    if (job.series === "dreamtown" && (!format || format === "auto")) { format = "cliffhanger"; reasons.push("Format auto → A/B story"); }
    if (job.series === "whatiflabs" && !job.topic) {
      instruction = "Pick a fresh, surprising 'What if…?' topic with real science behind it, close to the themes of the best performers below.";
      reasons.push("Claude picks a new science topic, guided by the best-performing WhatIfLabs videos");
    }
    updateJob(job.id, { format, session_id: null, plan: JSON.stringify({ format, reasons, instruction, at: new Date().toISOString() }) });
  }
  fs.rmSync(path.join(dir, "render.json"), { force: true });

  const template = job.series === "whatiflabs" ? "whatiflabs" : `dreamtown-${format}`;
  if (!resuming) {
    fs.rmSync(path.join(dir, "agent.log"), { force: true });
    fs.rmSync(proj, { recursive: true, force: true });
    copyDir(path.join(AGENT_DIR, "templates", template), proj);
  }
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
  write(resuming ? `▶ CONTINUE — the work so far is kept; going on from where it stopped` : `START ${template} — ${instruction || job.topic}`);
  for (const r of reasons) write(`🧠 ${r}`);

  // Free check before any money is spent: can this server make a voice?
  const pre = await preflight(dir);
  if (pre) {
    write(`❌ ${pre}`); out.end();
    return { ok: false, error: pre, cost: jobSpent(job.id) };
  }
  write("✔ Server check passed (voice + captions + ffmpeg)");

  // Hard budget for the whole job (all runs, retries, review). Never more than this.
  const budget = Number(getSetting("max_budget_usd")) || 2;
  const spent0 = jobSpent(job.id);
  const left = () => budget - jobSpent(job.id);
  const final = path.join(proj, "output", "final.mp4");
  const metaFile = path.join(proj, "output", "meta.json");
  const failed = path.join(proj, "output", "FAILED.txt");
  const done = () => fs.existsSync(final) && fs.statSync(final).size > 100000 && fs.existsSync(metaFile);
  let runNo = db.prepare("SELECT COALESCE(MAX(run),0) r FROM spend WHERE job_id=?").get(job.id).r;
  const call = (o) => agentRun({ proj, dir, playbook, abortController, write, jobId: job.id, run: ++runNo, ...o });
  write(`💰 Budget $${budget.toFixed(2)} for this video${spent0 ? ` ($${spent0.toFixed(2)} already used by an earlier try)` : ""}`);
  if (left() < 0.4) {
    out.end();
    return { ok: false, error: `Budget used up ($${jobSpent(job.id).toFixed(2)} of $${budget}). Raise "Max kharcha per video" or make a new video.`, cost: jobSpent(job.id), budget: true };
  }

  // Phase 1 (build): ~72% of what is left, so there is always money to finish.
  const buildCap = +(left() * 0.72).toFixed(2);
  const budgetNote = `\n\n## Budget\nThis whole video must cost at most $${budget.toFixed(2)} in API usage. You have about $${buildCap.toFixed(2)} for building; ` +
    `after that you are stopped and asked to finish with what exists. Work economically (see the playbook's Budget rules).`;
  const resumeNote = `The server was restarted (or the video was stopped) while you were working. Everything in ${proj} is kept, ` +
    `but any command that was running then (for example a render) was stopped. First look at what exists (ls -la output renders audio assets; ` +
    `SCRIPT.txt, assets/segs.json, compositions/) to see which playbook steps are already done, then continue from the first unfinished step. ` +
    `Do NOT redo finished steps and do not rewrite the story. If renders/full.mp4 is missing or was cut off, render again. ` +
    `Money left for this video: $${left().toFixed(2)}.`;
  let run = { result: "", sessionId: job.session_id || null };
  if (resuming && done()) {
    write("✔ The finished video was already saved: skipping straight to the end");
  } else if (resuming) {
    write(`💰 Continue limit $${buildCap.toFixed(2)}, $${(left() - buildCap).toFixed(2)} kept for finishing`);
    const before = jobSpent(job.id);
    if (job.session_id) run = await call({ kind: "build", budget: buildCap, resume: job.session_id, prompt: resumeNote });
    // The old conversation could not be reopened (it failed at once, nearly free): start a new one that reads the folder.
    const reopenFailed = job.session_id && !done() && !abortController.signal.aborted && /^error/i.test(run.result) && jobSpent(job.id) - before < 0.05;
    if (!job.session_id || reopenFailed) {
      if (job.session_id) write("Old conversation could not be reopened: continuing with a new one (the folder's work is kept)");
      run = await call({ kind: "build", budget: +(left() * 0.72).toFixed(2), prompt: prompt + "\n\n## IMPORTANT: continue, do not start over\n" + resumeNote + budgetNote });
    }
  } else {
    write(`💰 Build phase limit $${buildCap.toFixed(2)}, $${(left() - buildCap).toFixed(2)} kept for finishing`);
    run = await call({ kind: "build", budget: buildCap, prompt: prompt + budgetNote });
  }
  updateJob(job.id, { cost_usd: jobSpent(job.id), session_id: run.sessionId || null });

  // Phase 2 (finish): the build ran out of money before a final video, so finish with what exists, cheaply.
  if (!done() && !abortController.signal.aborted && run.sessionId && /budget/i.test(run.result) && left() >= 0.15) {
    const cap = +(left() - 0.15).toFixed(2);
    write(`💰 Build limit reached. Finishing with what exists (limit $${cap.toFixed(2)})`);
    run = await call({ kind: "finish", budget: cap, resume: run.sessionId, effort: "low",
      prompt: `STOP building: the money for building is used up. Finish NOW with what exists, spending as little as possible: ` +
        `if SCRIPT/voice/captions are missing, make the simplest version; run hf check and fix only blocking errors; ` +
        `no new snapshots unless a render failed; hf render -o renders/full.mp4; finish.sh renders/full.mp4 output/final.mp4; write output/meta.json. ` +
        `If a video truly cannot be finished, write output/FAILED.txt.` });
    updateJob(job.id, { cost_usd: jobSpent(job.id) });
  }

  // Quality gate: only while the budget allows a review (~$0.15) and a fix (~$0.6).
  let review = null;
  for (let round = 1; round <= 2 && done() && bool("quality_review") && !abortController.signal.aborted; round++) {
    if (left() < 0.25) { write(`💰 Skipping quality review: only $${left().toFixed(2)} left`); break; }
    try {
      const meta = JSON.parse(fs.readFileSync(metaFile, "utf8"));
      const script = fs.existsSync(path.join(proj, "SCRIPT.txt")) ? fs.readFileSync(path.join(proj, "SCRIPT.txt"), "utf8") : "";
      review = await reviewVideo(final, meta, script, job.id);
      write(`REVIEW ${round}: ${review.pass ? "PASS" : "FAIL"} ${review.score}/10 ${review.issues.join(" | ")}`);
      updateJob(job.id, { review: JSON.stringify(review), cost_usd: jobSpent(job.id) });
      if (review.pass) break;
      if (left() < 0.6 || !run.sessionId) { write(`💰 Only $${left().toFixed(2)} left: keeping the video without fixes.`); break; }
      run = await call({ kind: "fix", budget: +(left() - 0.15).toFixed(2), resume: run.sessionId,
        prompt: `A strict reviewer watched output/final.mp4 and found these problems:\n- ${review.issues.join("\n- ")}\n\n` +
          `Fix them in the project (most important first; budget left is about $${(left() - 0.05).toFixed(2)}), run hf check, ` +
          `re-render, run finish.sh again to overwrite output/final.mp4, and update output/meta.json if the text needs it.` });
      updateJob(job.id, { cost_usd: jobSpent(job.id) });
    } catch (e) { write(`Review error: ${e.message}`); break; }
  }
  const total = jobSpent(job.id);
  write(`💰 Total cost of this video: $${total.toFixed(2)} of $${budget.toFixed(2)} budget`);
  out.end();

  if (done()) {
    const meta = JSON.parse(fs.readFileSync(metaFile, "utf8"));
    fs.copyFileSync(final, path.join(dir, "video.mp4"));
    makeThumb(job.id);
    return { ok: true, meta, cost: total, review };
  }
  const overBudget = /budget/i.test(run.result);
  const reason = fs.existsSync(failed) ? fs.readFileSync(failed, "utf8")
    : overBudget ? `Budget of $${budget} ran out before the video was finished ($${total.toFixed(2)} spent)`
    : `Agent ended without a video (${run.result.slice(0, 300)})`;
  log("job", `#${job.id} failed: ${reason}`);
  return { ok: false, error: reason, cost: total, budget: overBudget };
}

async function agentRun({ prompt, proj, dir, playbook, abortController, write, budget, resume, jobId, run, kind, effort }) {
  let cost = 0, result = "", sessionId = resume || null, step = 0, runSpent = 0, stoppedByUs = false;
  const model = getSetting("model") || "claude-opus-5-5";
  const seen = new Set();
  // Our own hard limit, counted from every billed API call of this run (tokens x price). It does not depend
  // on the SDK's own total, which can include an earlier part of a reopened conversation.
  const runAbort = new AbortController();
  const onJobAbort = () => runAbort.abort();
  abortController.signal.addEventListener("abort", onJobAbort);
  const q = query({
    prompt,
    options: {
      cwd: proj,
      resume: resume || undefined,
      model,
      effort: effort || getSetting("effort") || "medium",
      // SDK limit only as a backstop for a fresh conversation; our own counter below is the real limit.
      maxBudgetUsd: resume ? undefined : +(budget * 1.5).toFixed(2),
      maxTurns: 400,
      abortController: runAbort,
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
        RS_JOB_DIR: dir,
        HF_VERSION: process.env.HF_VERSION || "0.10.59",
        KOKORO_DIR: process.env.KOKORO_DIR || path.join(ROOT, "models", "kokoro"),
        BASH_DEFAULT_TIMEOUT_MS: "600000",
        BASH_MAX_TIMEOUT_MS: "9000000",
      },
    },
  });
  try {
  for await (const msg of q) {
    if (msg.session_id && msg.session_id !== sessionId) {
      sessionId = msg.session_id;
      updateJob(jobId, { session_id: sessionId }); // saved at once, so a restart can reopen this conversation
    }
    if (msg.type === "assistant") {
      // One API call can arrive as several messages with the same id: record its usage once.
      const mid = msg.message?.id;
      if (mid && !seen.has(mid) && msg.message.usage) {
        seen.add(mid);
        const tools = (msg.message.content || []).filter((b) => b.type === "tool_use").map((b) => b.name).join(",");
        recordCall({ job_id: jobId, kind, run, step: ++step, model: msg.message.model || model, usage: msg.message.usage, note: tools || "text" });
        runSpent += estimate(msg.message.model || model, msg.message.usage);
        if (runSpent >= budget && !stoppedByUs) {
          stoppedByUs = true;
          write(`💰 Limit of this phase reached ($${runSpent.toFixed(2)} of $${budget.toFixed(2)}): stopping it`);
          runAbort.abort();
        }
      }
      for (const b of msg.message.content || []) {
        if (b.type === "text" && b.text.trim()) write(`🤖 ${b.text.trim().slice(0, 600)}`);
        if (b.type === "tool_use") {
          const i = b.input || {};
          write(`🔧 ${b.name} ${(i.command || i.file_path || i.pattern || i.skill || "").toString().slice(0, 300)}`);
        }
      }
    } else if (msg.type === "user" && Array.isArray(msg.message?.content)) {
      // Short preview of each tool result, so the live log shows what happened.
      for (const b of msg.message.content) {
        if (b.type !== "tool_result") continue;
        const txt = (Array.isArray(b.content) ? b.content.map((c) => c.text || (c.type === "image" ? "[image]" : "")).join(" ") : String(b.content || ""))
          .replace(/\s+/g, " ").trim();
        if (txt) write(`   ${b.is_error ? "⚠" : "↳"} ${txt.slice(0, 220)}`);
      }
    } else if (msg.type === "result") {
      // A fresh conversation: the SDK total also covers hidden helper calls, so take the larger.
      // A reopened one: the SDK total may include the earlier part (already counted), so use our own count.
      const sdk = msg.total_cost_usd || 0;
      cost = resume ? runSpent : Math.max(runSpent, sdk);
      result = stoppedByUs ? "error_max_budget_usd" : msg.subtype === "success" ? (msg.result || "") : msg.subtype;
      write(`RESULT ${msg.subtype} cost $${cost.toFixed(2)} turns ${msg.num_turns}`);
      recordRunTotal({ job_id: jobId, kind, run, model, cost, turns: msg.num_turns, subtype: `${msg.subtype}, sdk $${sdk.toFixed(2)}` });
    }
  }
  } catch (e) {
    // Stopped by us or crashed before reporting a total: its recorded steps count against the budget.
    cost = runSpent;
    result = stoppedByUs ? "error_max_budget_usd" : `error: ${String(e?.message || e).slice(0, 300)}`;
    if (!stoppedByUs) write(`⚠ Run stopped: ${result}`);
  } finally {
    abortController.signal.removeEventListener("abort", onJobAbort);
  }
  return { cost, result, sessionId };
}

// Returns an error text when the server cannot make a video (costs nothing), else null.
export async function preflight(dir) {
  try { await execFileP("ffmpeg", ["-version"], { timeout: 20000 }); }
  catch { return "SERVER SETUP: ffmpeg is missing. Run: sudo reel-studio-update"; }
  const txt = path.join(dir, "preflight.txt"), wav = path.join(dir, "preflight.wav");
  try {
    fs.writeFileSync(txt, "Voice check.\n");
    await execFileP(path.join(ROOT, "venv", "bin", "python"), [path.join(TOOLS, "tts.py"), txt, wav], {
      timeout: 180000,
      env: { ...process.env, KOKORO_DIR: process.env.KOKORO_DIR || path.join(ROOT, "models", "kokoro") } });
  } catch (e) {
    const err = String(e.stderr || e.message || e).trim().split("\n").slice(-2).join(" ").slice(0, 300);
    return `SERVER SETUP: the voice (Kokoro) does not work on this server, so no video was started and nothing was spent. Run: sudo reel-studio-update — ${err}`;
  } finally { fs.rmSync(txt, { force: true }); fs.rmSync(wav, { force: true }); }
  try {
    await execFileP(path.join(ROOT, "venv", "bin", "python"), ["-c",
      "from faster_whisper import WhisperModel; WhisperModel('base.en', device='cpu', compute_type='int8')"], { timeout: 300000 });
  } catch (e) {
    const err = String(e.stderr || e.message || e).trim().split("\n").slice(-1)[0].slice(0, 300);
    return `SERVER SETUP: captions (Whisper) do not work on this server, so no video was started and nothing was spent. Run: sudo reel-studio-update — ${err}`;
  }
  return null;
}

// Poster image for the dashboard, taken from the finished video.
export function makeThumb(id) {
  const v = path.join(jobDir(id), "video.mp4"), t = path.join(jobDir(id), "thumb.jpg");
  try {
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", "2.5", "-i", v, "-frames:v", "1", "-vf", "scale=360:-2", "-q:v", "4", t], { timeout: 30000 });
    return true;
  } catch { return false; }
}
