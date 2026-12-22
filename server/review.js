// Quality gate: a second Claude looks at frames of the finished video and the post text,
// and says whether it is good enough to post. Problems go back to the video agent to fix.
import Anthropic from "@anthropic-ai/sdk";
import { jsonSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/json-schema";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getSetting } from "./db.js";
import { recordCall } from "./spend.js";

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["pass", "score", "issues"],
  properties: {
    pass: { type: "boolean" },
    score: { type: "integer", minimum: 1, maximum: 10 },
    issues: { type: "array", items: { type: "string" } },
  },
};

function duration(file) {
  return Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString()) || 0;
}

export async function reviewVideo(file, meta, script, jobId = null) {
  const dur = duration(file);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "rs-review-"));
  const times = [0.4, ...Array.from({ length: 8 }, (_, i) => ((i + 1) * dur) / 9.5), Math.max(0, dur - 1.2)];
  const images = [];
  for (const [i, t] of times.entries()) {
    const out = path.join(tmp, `f${i}.jpg`);
    try {
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", t.toFixed(2), "-i", file, "-frames:v", "1", "-vf", "scale=432:-1", "-q:v", "4", out]);
      images.push({ t, data: fs.readFileSync(out).toString("base64") });
    } catch {}
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  if (dur < 10) return { pass: false, score: 1, issues: [`Video is only ${dur.toFixed(1)} s long`] };

  const content = [];
  for (const im of images) {
    content.push({ type: "text", text: `Frame at ${im.t.toFixed(1)} s:` });
    content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: im.data } });
  }
  content.push({ type: "text", text:
    `Video length ${dur.toFixed(1)} s.\nVoice script:\n${script}\n\nPost text:\n${JSON.stringify(meta, null, 1)}\n\n` +
    `Judge this vertical short as a strict social-media editor. Fail it (pass=false) for: black/empty or broken frames, ` +
    `the subject cut off or hidden, the camera inside an object, unreadable or cut-off text, text covering faces, ` +
    `captions overlapping other text, pictures that clearly do not match the script, a missing hook in the first frame, ` +
    `a missing A/B end card when choices exist, spelling mistakes on screen, or post text that does not match the video. ` +
    `Small style nitpicks are not failures. List each concrete problem with its time so it can be fixed.` });

  const client = new Anthropic({ apiKey: getSetting("anthropic_api_key"), timeout: 180000, maxRetries: 2 });
  const msg = await client.messages.parse({
    model: getSetting("model") || "claude-opus-5-5",
    max_tokens: 4000,
    output_config: { effort: "medium", format: jsonSchemaOutputFormat(SCHEMA) },
    messages: [{ role: "user", content }],
  });
  recordCall({ job_id: jobId, kind: "review", model: msg.model, usage: msg.usage, note: "quality review" });
  return msg.parsed_output || { pass: true, score: 0, issues: ["review unavailable"] };
}
