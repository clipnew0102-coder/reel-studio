const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
let S = null;

async function api(path, body, method) {
  const r = await fetch(path, {
    method: method || (body ? "POST" : "GET"),
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 401) { showLogin(); throw new Error("login"); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || r.statusText);
  return d;
}
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (iso) => {
  if (!iso) return "";
  try { return new Intl.DateTimeFormat("en-GB", { timeZone: S?.settings.timezone || "Asia/Karachi", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: true }).format(new Date(iso.includes("T") ? iso : iso.replace(" ", "T") + "Z")); } catch { return iso; }
};
const STATUS = {
  queued: "Line mein", running: "Ban rahi hai…", review: "Approve karo", approved: "Post ho rahi hai",
  scheduled: "Scheduled", published: "Live ✓", failed: "Failed", rejected: "Rejected", ready_manual: "Download karo",
};

function showLogin() { $("#app").classList.add("hidden"); $("#login").classList.remove("hidden"); }
$("#loginForm").onsubmit = async (e) => {
  e.preventDefault();
  try { await api("/api/login", { password: $("#pw").value }); $("#login").classList.add("hidden"); boot(); }
  catch (err) { $("#loginErr").textContent = err.message; }
};
$("#logout").onclick = async () => { await api("/api/logout", {}); showLogin(); };

function tab() {
  const t = (location.hash || "#videos").slice(1);
  $$(".tab").forEach((s) => s.classList.toggle("hidden", s.id !== "tab-" + t));
  $$("nav a").forEach((a) => a.classList.toggle("on", a.dataset.tab === t));
}
window.onhashchange = () => { tab(); onTab(); };
function onTab() {
  const t = (location.hash || "#videos").slice(1);
  if (t === "stats") loadStats();
  if (t === "server") loadSystem();
  if (t === "finance") loadFinance();
  if (t === "comments") loadComments();
}

function jobCard(j) {
  const m = j.meta || {};
  const media = j.has_video
    ? `<video src="/media/${j.id}.mp4" poster="/media/${j.id}.jpg" controls preload="none" playsinline></video>`
    : j.thumb ? `<a href="${esc(j.post_url || "#")}" target="_blank" rel="noopener"><img class="thumb" src="${esc(j.thumb)}" loading="lazy" referrerpolicy="no-referrer" alt=""></a>`
    : `<div class="ph">${j.status === "running" ? "⏳ Claude video bana raha hai…" : j.status === "queued" ? "🕒 Line mein — pichli video ke baad shuru hogi" : j.status === "failed" ? "❌ " + esc((j.error || "").slice(0, 160)) : "🎬"}</div>`;
  const prog = j.status === "running" ? `<div class="prog" id="prog-${j.id}">${progHtml(PROG[j.id])}</div>` : "";
  const plan = j.plan?.reasons?.length ? `<details><summary class="small">🧠 Kyun ye chuna</summary><div class="small">${j.plan.reasons.map((r) => "• " + esc(r)).join("<br>")}</div></details>` : "";
  const rv = j.review ? (() => { try { const r = JSON.parse(j.review); return `<div class="small">Quality: ${r.score}/10 ${r.pass ? "✓" : "⚠ " + esc(r.issues.slice(0, 2).join("; "))}</div>`; } catch { return ""; } })() : "";
  const stats = j.views != null ? `<div class="small">👁 ${num(j.views)} views · ❤ ${num(j.likes || 0)} · 💬 ${num(j.comments_n || 0)}</div>` : "";
  const votes = j.votes ? `<div class="small">Votes: A ${j.votes.A} · B ${j.votes.B}</div>` : "";
  const pub = j.publish_at ? `<div class="small">Post: ${fmt(j.publish_at)}</div>` : "";
  const btn = [];
  if (j.status === "review") btn.push(`<button data-a="approve">✓ Approve</button>`, `<button class="ghost" data-a="publish_now">Post now</button>`, `<button class="ghost" data-a="retry">↻ Dobara</button>`, `<button class="ghost" data-a="reject">✕</button>`);
  if (j.status === "running" || j.status === "queued") btn.push(`<button class="ghost" data-a="cancel">Cancel</button>`);
  if (j.status === "failed" || (j.status === "rejected" && !j.meta)) btn.push(`<button data-a="continue">▶ Continue (jahan ruki thi)</button>`, `<button class="ghost" data-a="retry">↻ Dobara banao (zero se)</button>`);
  if (j.has_video) btn.push(`<a class="small" href="/media/${j.id}.mp4?dl=1">⬇ Download</a>`);
  if (j.status === "ready_manual") btn.push(`<button class="ghost small" data-a="mark_published">Upload kar di ✓</button>`);
  btn.push(`<button class="ghost small" data-log="${j.id}">Log</button>`);
  return `<div class="card job" data-id="${j.id}">
    ${media}
    <div class="row between"><span class="badge st-${j.status}">${STATUS[j.status] || j.status}</span><span class="small">#${j.id} · ${j.series}${j.format ? " · " + j.format : ""} · $${(j.cost_usd || 0).toFixed(2)}</span></div>
    <div class="title">${esc(m.title || j.topic || "(Claude topic chunega)")}</div>
    ${m.choices ? `<div class="small">A: ${esc(m.choices.A)} · B: ${esc(m.choices.B)}</div>` : ""}
    ${prog}${votes}${pub}${stats}${rv}${plan}
    ${m.title ? `<details><summary class="small">Post text</summary><div class="mono small">${esc(m.description)}\n\nInstagram:\n${esc(m.instagram_caption)}\n\nTags: ${esc((m.tags || []).join(", "))}</div></details>` : ""}
    <div class="row">${btn.join("")}</div>
  </div>`;
}

function renderSlots() {
  let slots = [];
  try { slots = JSON.parse(S.settings.schedule); } catch {}
  $("#slots").innerHTML = slots.map((s, i) => `
    <div class="slot" data-i="${i}">
      <label class="switch"><input type="checkbox" class="s-on" ${s.enabled ? "checked" : ""}/><span></span></label>
      <input type="time" class="s-time" value="${esc(s.time)}" />
      <select class="s-series"><option value="dreamtown" ${s.series === "dreamtown" ? "selected" : ""}>Dream town</option><option value="whatiflabs" ${s.series === "whatiflabs" ? "selected" : ""}>WhatIfLabs</option></select>
      <select class="s-format"><option value="auto">Auto</option><option value="cliffhanger" ${s.format === "cliffhanger" ? "selected" : ""}>A/B story</option><option value="emotional" ${s.format === "emotional" ? "selected" : ""}>Emotional</option></select>
      <button class="ghost small s-del">✕</button>
    </div>`).join("");
  $$(".s-del").forEach((b) => (b.onclick = () => { b.closest(".slot").remove(); }));
}
function readSlots() {
  return $$("#slots .slot").map((el) => ({
    enabled: $(".s-on", el).checked, time: $(".s-time", el).value, series: $(".s-series", el).value,
    format: $(".s-series", el).value === "dreamtown" ? $(".s-format", el).value : null,
  }));
}
$("#addSlot").onclick = () => {
  const slots = readSlots(); slots.push({ enabled: true, time: "19:00", series: "dreamtown", format: "auto" });
  S.settings.schedule = JSON.stringify(slots); renderSlots();
};
$("#saveSlots").onclick = async () => { await api("/api/settings", { schedule: JSON.stringify(readSlots()) }); toast("Schedule saved ✓"); refresh(); };

function fullAutoOn() { return S.settings.auto_publish === "1" && S.settings.auto_comments === "1"; }
async function setFullAuto(on) {
  await api("/api/settings", { auto_publish: on ? "1" : "0", auto_comments: on ? "1" : "0", schedule: JSON.stringify(readSlots()) });
  toast(on ? "Full Auto ON ✓ — ab sab kuch khud hoga" : "Full Auto OFF");
  refresh();
}

function render() {
  const st = S.settings;
  const running = S.jobs.find((j) => j.status === "running");
  const review = S.jobs.filter((j) => j.status === "review").length;
  $("#statusbar").innerHTML = `
    <span>${fullAutoOn() ? "🟢 <b>Full Auto ON</b>" : "⚪ Full Auto OFF"}</span>
    <span>Ab: <b>${running ? "#" + running.id + " ban rahi hai" : "khaali"}</b></span>
    <span>Approve ke liye: <b>${review}</b></span>
    <span>30 din ka kharcha: <b>$${S.spend_30d.toFixed(2)}</b></span>
    ${S.activity.some((a) => a.kind === "alert" && Date.now() - new Date(a.created_at.replace(" ", "T") + "Z") < 864e5) ? `<span class="err">⚠ Alert: Settings → Activity dekho</span>` : ""}
    ${!st.anthropic_api_key ? `<span class="err">⚠ Settings mein Claude API key daalo</span>` : ""}
    ${!st.zernio_api_key ? `<span class="err">⚠ Settings mein Zernio key daalo</span>` : ""}`;
  $("#jobs").innerHTML = S.jobs.map(jobCard).join("") || `<div class="card">Abhi koi video nahi. "+ New" se banao ya Schedule ON karo.</div>`;
  $$("#jobs [data-a]").forEach((b) => (b.onclick = async () => {
    const id = b.closest(".job").dataset.id, a = b.dataset.a;
    if (a === "reject" && !confirm("Reject?")) return;
    try { await api(`/api/jobs/${id}/${a}`, {}); toast("✓"); refresh(); } catch (e) { alert(e.message); }
  }));
  $$("#jobs [data-log]").forEach((b) => (b.onclick = () => openLog(b.dataset.log)));
  pollProgress();

  // comments
  $("#autoComments").checked = st.auto_comments === "1";
  $("#cInt").textContent = st.comment_interval_min;
  if (location.hash === "#comments") loadComments();

  // settings form (filled once, and again after Save, so typing is never overwritten)
  const f = $("#settingsForm");
  if (!f.dataset.filled) for (const [k, v] of Object.entries(st)) {
    const el = f.elements[k];
    if (!el) continue;
    if (el.type === "checkbox") el.checked = v === "1"; else el.value = v;
  }
  f.dataset.filled = "1";
  $("#ytStatus").textContent = st.youtube_connected || "not connected";
  $("#redir").textContent = location.origin + "/oauth/google/callback";
  $("#leadH").textContent = st.lead_hours;
  $("#activity").textContent = S.activity.map((a) => `${fmt(a.created_at)}  [${a.kind}] ${a.message}`).join("\n");
  const fa = $("#fullAuto"); if (fa) fa.checked = fullAutoOn();
}

$("#autoComments").onchange = async (e) => { await api("/api/settings", { auto_comments: e.target.checked ? "1" : "0" }); refresh(); };
$("#runComments").onclick = async (e) => { e.target.disabled = true; try { const r = await api("/api/comments/run", {}); toast(r.error || r.skipped || `Replied ${r.replied}, removed ${r.removed}`); } finally { e.target.disabled = false; refresh(); } };
$("#settingsForm").onsubmit = async (e) => {
  e.preventDefault();
  const body = {};
  for (const el of e.target.elements) {
    if (!el.name) continue;
    body[el.name] = el.type === "checkbox" ? (el.checked ? "1" : "0") : el.value;
  }
  await api("/api/settings", body);
  delete e.target.dataset.filled;
  $("#savedMsg").textContent = "Saved ✓"; setTimeout(() => ($("#savedMsg").textContent = ""), 2500);
  refresh();
};
$("#changePw").onclick = async () => {
  try { await api("/api/password", { old: $("#oldPw").value, new: $("#newPw").value }); toast("Password changed ✓"); } catch (e) { alert(e.message); }
};
$("#seriesSel").onchange = (e) => $("#formatRow").classList.toggle("hidden", e.target.value !== "dreamtown");
$("#newForm").onsubmit = async (e) => {
  e.preventDefault();
  const fd = Object.fromEntries(new FormData(e.target));
  const r = await api("/api/jobs", fd);
  toast(`Video #${r.id} line mein lag gayi ✓`);
  e.target.reset(); location.hash = "#videos"; refresh();
};

async function loadFreeSlots() {
  const sel = $("#freeSlots"); if (!sel) return;
  const list = await api("/api/slots/free").catch(() => []);
  const fmt = (s) => new Date(s.at).toLocaleString([], { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  sel.innerHTML = list.length ? list.map((s) => `<option value="${esc(s.key)}">${esc(fmt(s))} · ${esc(s.series)} · ${esc(s.format)}</option>`).join("")
    : `<option value="">Koi khaali slot nahi (Schedule mein slot ON karo)</option>`;
}
loadFreeSlots();
window.addEventListener("hashchange", () => { if (location.hash === "#new") loadFreeSlots(); });
$("#uploadForm").onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target, file = f.file.files[0], msg = $("#uploadMsg");
  if (!file) return;
  if (file.size > 50 * 1024 * 1024) { msg.textContent = "File 50 MB se badi hai"; return; }
  const meta = { slot: f.slot.value, title: f.title.value, description: f.description.value, instagram_caption: f.instagram_caption.value, tags: f.tags.value };
  msg.textContent = "Upload ho rahi hai…"; f.querySelector("button").disabled = true;
  try {
    const r = await fetch("/api/jobs/upload", { method: "POST", headers: { "Content-Type": file.type || "video/mp4", "x-meta": encodeURIComponent(JSON.stringify(meta)) }, body: file });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || r.statusText);
    toast(`Video #${d.id} slot pe lag gayi ✓`); f.reset(); msg.textContent = ""; location.hash = "#videos"; refresh();
  } catch (err) { msg.textContent = "❌ " + err.message; }
  finally { f.querySelector("button").disabled = false; }
};

function toast(msg) {
  let t = $("#toast");
  if (!t) { t = document.createElement("div"); t.id = "toast"; t.style.cssText = "position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:#ffd23f;color:#000;padding:10px 16px;border-radius:10px;font-weight:700;z-index:9"; document.body.append(t); }
  t.textContent = msg; t.style.display = "block"; clearTimeout(t._h); t._h = setTimeout(() => (t.style.display = "none"), 3000);
}

async function refresh() {
  try { S = await api("/api/state"); } catch { return; }
  const firstSlots = !$("#slots").children.length;
  render();
  if (firstSlots) renderSlots();
}

function addFullAutoBox() {
  const box = document.createElement("div");
  box.className = "card narrow";
  box.innerHTML = `<label class="switch" style="font-size:18px;font-weight:800"><input type="checkbox" id="fullAuto"/><span></span> Full Auto</label>
    <p class="hint">ON karo aur bhool jao: har slot se pehle system comments ke votes dekh kar jeetne wale option ka agla part (ya nayi story) banayega — script, voice, video — aur time par YouTube + Instagram par khud post karega. Comments ka reply bhi khud. Koi haan/na nahi poochega.</p>`;
  $("#tab-schedule").prepend(box);
  $("#fullAuto").onchange = (e) => setFullAuto(e.target.checked);
}

async function loadHealth() {
  try {
    const h = await api("/api/health");
    const names = { ffmpeg: "ffmpeg", python_voice: "Voice test (Kokoro speaks)", voice_model: "Kokoro voice model", chrome: "Render browser",
      hyperframes_skills: "HyperFrames skills", claude_key: "Claude API key", zernio_key: "Zernio API key", zernio_accounts: "Zernio accounts" };
    $("#health").innerHTML = Object.entries(h.checks).map(([k, v]) => `${v === "checking" ? "⏳" : v ? "✅" : "❌"} ${names[k] || k}${v === "checking" ? " (checking, refresh in a minute)" : ""}`).join("<br>") +
      (h.voice_error ? `<br><small style="color:#f87171">${esc(h.voice_error)}</small>` : "") +
      `<br>💾 Disk free: ${h.disk_free} (used ${h.disk_used})`;
  } catch {}
}

async function boot() {
  loadHealth();
  $("#app").classList.remove("hidden");
  tab();
  await refresh();
  onTab();
  setInterval(refresh, 10000);
  setInterval(() => { if (location.hash === "#server") loadSystem(); }, 5000);
  setInterval(() => { if (location.hash === "#stats") loadStats(); }, 120000);
}
addFullAutoBox();
fetch("/api/state").then((r) => (r.status === 401 ? showLogin() : boot()));

// ---------- helpers ----------
const num = (n) => (n == null ? "–" : n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e4 ? Math.round(n / 1e3) + "K" : n >= 1e3 ? (n / 1e3).toFixed(1) + "K" : String(n));
const bytes = (b) => (b >= 1e9 ? (b / 1e9).toFixed(1) + " GB" : Math.round(b / 1e6) + " MB");
const dur = (s) => (s == null ? "" : s >= 3600 ? `${Math.floor(s / 3600)}h ${Math.round((s % 3600) / 60)}m` : s >= 60 ? `${Math.round(s / 60)} min` : `${Math.round(s)} s`);
const PCOL = { youtube: "#ff4d4d", instagram: "#d64bd1", "youtube-wil": "#5aa2ff", dreamtown: "#ffd23f", whatiflabs: "#5aa2ff", cliffhanger: "#ff9f43", emotional: "#3ecf8e" };
const PNAME = { youtube: "Dream town YouTube", instagram: "Dream town Instagram", "youtube-wil": "WhatIfLabs YouTube", dreamtown: "Dream town", whatiflabs: "WhatIfLabs", cliffhanger: "A/B story", emotional: "Emotional" };
function hbars(items, unit = "") {
  const max = Math.max(1, ...items.map((i) => i.value || 0));
  return items.map((i) => `<div class="hbar"><span class="lab" title="${esc(i.label)}">${esc(i.label)}</span>
    <span class="bar"><i style="width:${Math.max(2, (100 * (i.value || 0)) / max)}%;background:${i.color || "var(--acc)"}"></i></span><b>${num(i.value || 0)}${unit}</b></div>`).join("") || `<p class="hint">Abhi data nahi.</p>`;
}
function lineChart(series, { yMax, ySuffix = "", xLabel } = {}) {
  const pts = series.flatMap((s) => s.points);
  if (!pts.length) return `<p class="hint">Abhi data nahi.</p>`;
  const W = 600, H = 170, L = 34, B = 18;
  const x0 = Math.min(...pts.map((p) => p.x)), x1 = Math.max(...pts.map((p) => p.x)) || x0 + 1;
  const ym = yMax || Math.max(1, ...pts.map((p) => p.y)) * 1.1;
  const X = (x) => L + ((x - x0) / Math.max(1, x1 - x0)) * (W - L - 6), Y = (y) => H - B - (y / ym) * (H - B - 8);
  const grid = [0, 0.5, 1].map((f) => `<line x1="${L}" x2="${W}" y1="${Y(ym * f)}" y2="${Y(ym * f)}" stroke="#2a2f3a"/><text x="2" y="${Y(ym * f) + 3}">${num(Math.round(ym * f))}${ySuffix}</text>`).join("");
  const lines = series.map((s) => `<polyline fill="none" stroke="${s.color}" stroke-width="2.5" points="${s.points.map((p) => `${X(p.x)},${Y(p.y)}`).join(" ")}"/>` +
    (s.points.length < 40 ? s.points.map((p) => `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="3" fill="${s.color}"/>`).join("") : "")).join("");
  const xl = xLabel ? `<text x="${L}" y="${H - 3}">${esc(xLabel(x0))}</text><text x="${W - 70}" y="${H - 3}">${esc(xLabel(x1))}</text>` : "";
  return `<svg class="line" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${grid}${lines}${xl}</svg>
    <div class="legend">${series.map((s) => `<span><b style="background:${s.color}"></b>${esc(s.name)}${s.last != null ? ": " + num(s.last) + ySuffix : ""}</span>`).join("")}</div>`;
}

// ---------- live progress of the video being made ----------
const PROG = {};
function progHtml(p) {
  if (!p) return "⏳ Shuru ho raha hai…";
  const steps = p.stages.map((st, i) => `<span class="${i < p.stage ? "done" : i === p.stage ? "now" : ""}">${i < p.stage ? "✓ " : ""}${esc(st.label)}</span>`).join("");
  const r = p.render;
  const rline = r && (p.stage === 8 || p.stages[p.stage]?.k === "fix") ? `<div>🎞️ Render: frame <b>${r.done || 0}/${r.total || "?"}</b>${r.fps ? ` · ${r.fps} frames/s` : ""}${r.eta_s ? ` · baaki ~<b>${dur(r.eta_s)}</b>` : ""}</div>` : "";
  const idea = p.idea ? `<div>💡 Topic: <b>${esc(p.idea.topic || "")}</b>${p.idea.why ? ` — <span class="hint">${esc(p.idea.why)}</span>` : ""}</div>` : `<div class="hint">💡 Topic abhi chuna ja raha hai…</div>`;
  const planR = p.plan?.reasons?.length ? `<div class="hint">🧠 ${p.plan.reasons.map(esc).join(" · ")}</div>` : "";
  return `<div class="row between"><b>${p.pct}%</b><span>${p.steps} steps · $${(p.cost || 0).toFixed(2)}</span></div>
    <div class="pbar"><i style="width:${p.pct}%"></i></div><div class="steps">${steps}</div>${idea}${planR}${rline}
    <div class="tail">${p.tail.map((l) => esc(l.slice(0, 160))).join("\n")}</div>`;
}
let progTimer = null;
async function pollProgress() {
  clearTimeout(progTimer);
  const running = (S?.jobs || []).filter((j) => j.status === "running");
  for (const j of running) {
    try {
      PROG[j.id] = await api(`/api/jobs/${j.id}/progress`);
      const el = $(`#prog-${j.id}`); if (el) el.innerHTML = progHtml(PROG[j.id]);
    } catch {}
  }
  if (running.length) progTimer = setTimeout(pollProgress, 3000);
}

// ---------- live log ----------
let logTimer = null, logSize = 0;
async function openLog(id) {
  clearTimeout(logTimer); logSize = 0;
  $("#logTitle").textContent = `Video #${id} — live log`;
  $("#logPre").textContent = "";
  $("#logDlg").showModal();
  const tick = async () => {
    if (!$("#logDlg").open) return;
    try {
      const r = await fetch(`/api/jobs/${id}/log${logSize ? `?from=${logSize}` : ""}`);
      const size = Number(r.headers.get("X-Log-Size") || 0), txt = await r.text();
      const pre = $("#logPre"), atEnd = pre.scrollTop + pre.clientHeight >= pre.scrollHeight - 30;
      if (txt) pre.textContent += txt;
      if (!pre.textContent) pre.textContent = "(abhi khaali)";
      if (atEnd || !logSize) pre.scrollTop = pre.scrollHeight;
      logSize = size;
      const job = S?.jobs.find((j) => j.id == id);
      $("#logLive").textContent = job?.status === "running" ? "🔴 LIVE — har 2 second update" : "";
    } catch {}
    logTimer = setTimeout(tick, 2000);
  };
  tick();
}

// ---------- comments, grouped per video ----------
async function loadComments() {
  let groups = [];
  try { groups = await api("/api/comments"); } catch { return; }
  const plat = (p) => (p === "youtube" ? "▶️" : p === "instagram" ? "📸" : p === "youtube-wil" ? "🔬" : "💬");
  const open = new Set($$("#commentGroups details[open]").map((d) => d.dataset.k));
  $("#commentGroups").innerHTML = groups.map((g, i) => `<details class="cgroup" data-k="${g.job_id || 0}" ${open.has(String(g.job_id || 0)) || (!open.size && i === 0) ? "open" : ""}>
    <summary>${g.thumb ? `<img src="${esc(g.thumb)}" referrerpolicy="no-referrer" loading="lazy">` : ""}
      <div><div class="title">${esc(g.title)}</div>
      <div class="small">💬 ${g.comments.length} comments · ↩ ${g.replied} replied · 🚫 ${g.removed} hidden${g.votes.A + g.votes.B ? ` · 🗳 A ${g.votes.A} / B ${g.votes.B}` : ""} · ${fmt(g.latest)}</div></div></summary>
    <table class="list">${g.comments.map((c) => `<tr><td>${plat(c.platform)}</td><td><b>${esc(c.author)}</b>: ${esc(c.text)}</td>
      <td>${c.action === "reply" ? "↩ " + esc(c.reply) : c.action === "remove" ? "🚫 hidden" : c.action === "seen" ? "✓ pehle se" : esc(c.action)}</td>
      <td class="small">${c.vote && c.vote !== "none" ? "Vote " + c.vote : ""}<br>${fmt(c.created_at)}</td></tr>`).join("")}</table>
  </details>`).join("") || `<p class="hint">Abhi koi comment handle nahi hua.</p>`;
}

// ---------- stats + brain ----------
async function loadStats() {
  let d;
  try { d = await api("/api/stats"); } catch { return; }
  // follower tiles: latest per channel
  const latest = {};
  for (const f of d.followers) latest[f.platform] = f;
  const tiles = Object.entries(latest).map(([p, f]) => `<div class="tile"><div class="l">${PNAME[p] || p}</div><div class="v">${num(f.followers)}</div><div class="l">followers${f.total_views ? ` · ${num(f.total_views)} total views` : ""}</div></div>`);
  for (const [p, g] of Object.entries(d.byPlatform)) tiles.push(`<div class="tile"><div class="l">${PNAME[p] || p} (posts in app)</div><div class="v">${num(g.views)}</div><div class="l">views · ❤ ${num(g.likes)} · 💬 ${num(g.comments)} · ${g.posts} posts</div></div>`);
  $("#tiles").innerHTML = tiles.join("") || `<div class="tile"><div class="l">Abhi stats nahi aaye — Zernio key daalo, phir "Abhi update karo" dabao.</div></div>`;

  // brain
  const n = d.next?.dreamtown;
  const best = d.byTopic[0];
  $("#brainCard").innerHTML = `<h3>🧠 Dimagh — agli automatic video kya hogi aur kyun</h3>
    ${n ? `<div>Dream town agli video: <b>${PNAME[n.format] || n.format}</b></div><div class="small">${n.reasons.map((r) => "• " + esc(r)).join("<br>")}</div>` : ""}
    ${d.next?.top_topics?.length ? `<div class="small" style="margin-top:6px">🏆 Sabse achhe topics (naye topic inhi jaise chune jaate hain): ${d.next.top_topics.map(esc).join(" · ")}</div>` : ""}
    ${best ? `<div class="small">Sabse zyada chalne wala: <b>${esc(best.key)}</b> — ${num(best.avg_views)} avg views</div>` : ""}
    <p class="hint">Schedule ke "Auto" slots yahi faisla use karte hain. Jo format/story zyada views, comments aur votes laaye, wahi zyada banta hai; doosra har 3 mein se 1 baar test hota rehta hai.</p>`;

  // followers over time
  const fs = {};
  for (const f of d.followers) (fs[f.platform] = fs[f.platform] || []).push({ x: Date.parse(f.day), y: f.followers });
  $("#chFollowers").innerHTML = lineChart(Object.entries(fs).map(([p, pts]) => ({ name: PNAME[p] || p, color: PCOL[p] || "#aaa", points: pts, last: pts.at(-1)?.y })),
    { xLabel: (x) => new Date(x).toLocaleDateString("en-GB", { day: "2-digit", month: "short" }) });
  $("#chSeries").innerHTML = d.bySeries.map((g) => `<div class="small"><b>${PNAME[g.key] || g.key}</b>: ${g.videos} videos · ${num(g.views)} views · avg ${num(g.avg_views)} · engagement ${g.engagement}%</div>`).join("") +
    hbars(Object.entries(d.byPlatform).map(([p, g]) => ({ label: PNAME[p] || p, value: g.views, color: PCOL[p] })));
  const vids = d.jobs.filter((j) => j.views != null);
  const lbl = (j) => `${j.series === "whatiflabs" ? "🔬 " : ""}${j.topic || j.title || "#" + j.id}`;
  $("#chViews").innerHTML = hbars(vids.slice().sort((a, b) => b.views - a.views).slice(0, 12).map((j) => ({ label: lbl(j), value: j.views, color: PCOL[j.format] || PCOL[j.series] })));
  $("#chComments").innerHTML = hbars(vids.slice().sort((a, b) => (b.comments || 0) - (a.comments || 0)).slice(0, 10).map((j) => ({ label: lbl(j), value: j.comments || 0, color: "#8f7bff" })));
  $("#chFormat").innerHTML = d.byFormat.map((g) => `<div class="small"><b>${PNAME[g.key] || g.key}</b>: ${g.videos} videos · avg ${num(g.avg_views)} views · engagement ${g.engagement}%</div>`).join("") +
    hbars(d.byFormat.map((g) => ({ label: (PNAME[g.key] || g.key) + " (avg views)", value: g.avg_views, color: PCOL[g.key] })));
  // best hour, shown in local time
  const tz = S?.settings.timezone || "Asia/Karachi";
  const offH = (() => { try { const d0 = new Date(); const l = new Date(d0.toLocaleString("en-US", { timeZone: tz })); return Math.round((l - new Date(d0.toLocaleString("en-US", { timeZone: "UTC" }))) / 3.6e6); } catch { return 5; } })();
  const hrs = d.byHourUtc.map((h) => ({ ...h, local: (h.hour + offH + 24) % 24 })).sort((a, b) => a.local - b.local);
  $("#chHours").innerHTML = hbars(hrs.map((h) => ({ label: `${String(h.local).padStart(2, "0")}:00 (${h.posts} posts)`, value: h.avg_views, color: "#3ecf8e" }))) + `<p class="hint">Avg views per post, post karne ke ghante ke hisaab se (${tz}).</p>`;
  $("#topicTable").innerHTML = `<tr><td><b>Topic / story</b></td><td><b>Videos</b></td><td><b>Views</b></td><td><b>Avg</b></td><td><b>❤</b></td><td><b>💬</b></td></tr>` +
    d.byTopic.map((t) => `<tr><td>${esc(t.key)}</td><td>${t.videos}</td><td>${num(t.views)}</td><td>${num(t.avg_views)}</td><td>${num(t.likes)}</td><td>${num(t.comments)}</td></tr>`).join("");
}
$("#syncStats").onclick = async (e) => {
  e.target.disabled = true;
  try { const r = await api("/api/analytics/sync", {}); toast(`Updated ${r.updated} posts ✓`); loadStats(); } catch (err) { alert(err.message); }
  e.target.disabled = false;
};

// ---------- server hardware ----------
async function loadSystem() {
  let d;
  try { d = await api("/api/system"); } catch { return; }
  const last = d.history.at(-1) || { cpu: 0, mem: 0, swap: 0 };
  const memUsed = d.mem.total - d.mem.available, diskUsed = (d.disk.total || 0) - (d.disk.free || 0);
  const col = (p) => (p > 85 ? "var(--bad)" : p > 65 ? "#ff9f43" : "var(--ok)");
  const tile = (l, v, sub, pct) => `<div class="tile"><div class="l">${l}</div><div class="v">${v}</div><div class="l">${sub}</div>${pct != null ? `<div class="gauge"><i style="width:${pct}%;background:${col(pct)}"></i></div>` : ""}</div>`;
  const memPct = Math.round((100 * memUsed) / d.mem.total), diskPct = d.disk.total ? Math.round((100 * diskUsed) / d.disk.total) : 0;
  $("#sysTiles").innerHTML = [
    tile("CPU", `${last.cpu}%`, `${d.cpu.cores} cores · load ${d.cpu.load.join(" / ")}`, last.cpu),
    tile("RAM", `${memPct}%`, `${bytes(memUsed)} / ${bytes(d.mem.total)}`, memPct),
    tile("Swap", d.mem.swap_total ? `${Math.round((100 * (d.mem.swap_total - d.mem.swap_free)) / d.mem.swap_total)}%` : "–", d.mem.swap_total ? `${bytes(d.mem.swap_total - d.mem.swap_free)} / ${bytes(d.mem.swap_total)}` : "no swap", d.mem.swap_total ? Math.round((100 * (d.mem.swap_total - d.mem.swap_free)) / d.mem.swap_total) : null),
    tile("Disk", `${diskPct}%`, `${bytes(d.disk.free || 0)} free of ${bytes(d.disk.total || 0)}`, diskPct),
    tile("Ab kya chal raha hai", d.running ? `#${d.running}` : "Idle", d.render?.fps ? `render ${d.render.fps} frames/s · baaki ${dur(d.render.eta_s)}` : d.running ? "video ban rahi hai" : "koi video nahi ban rahi", null),
    tile("Uptime", dur(d.uptime_s), d.hostname, null),
  ].join("");
  $("#sysAdvice").innerHTML = d.advice.map((a) => `<div>• ${esc(a)}</div>`).join("");
  const H = d.history;
  $("#sysChart").innerHTML = lineChart([
    { name: "CPU %", color: "#ff9f43", points: H.map((h) => ({ x: h.t, y: h.cpu })), last: last.cpu },
    { name: "RAM %", color: "#5aa2ff", points: H.map((h) => ({ x: h.t, y: h.mem })), last: last.mem },
    { name: "Swap %", color: "#8f7bff", points: H.map((h) => ({ x: h.t, y: h.swap })), last: last.swap },
  ], { yMax: 100, ySuffix: "%", xLabel: (x) => new Date(x).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) });
  $("#sysInfo").innerHTML = `CPU: ${esc(d.cpu.model)}<br>OS: ${esc(d.os)}<br><span class="hint">Video slow ban rahi ho aur CPU 90%+ rahe to zyada cores wala VPS lo (4–8 cores). RAM 85%+ ya swap zyada ho to 4 GB RAM lo.</span>`;
}

// ---------- finance ----------
const usd = (c) => "$" + (c || 0).toFixed(c >= 10 ? 1 : 2);
async function loadFinance() {
  let d;
  try { d = await api("/api/finance"); } catch { return; }
  const t = d.tiles;
  const tile = (l, v, sub) => `<div class="tile"><div class="l">${l}</div><div class="v">${v}</div><div class="l">${sub || ""}</div></div>`;
  $("#finTiles").innerHTML = [
    tile("Aaj", usd(t.today)), tile("7 din", usd(t.d7)), tile("30 din", usd(t.d30)), tile("Ab tak kul", usd(t.all)),
    tile("Ek video ka average", usd(t.avg_video), `${t.videos_done} videos bani`),
    tile("❌ Fail videos pe zaya", usd(t.wasted), "ye paisa kisi video mein nahi laga"),
    tile("Comment replies", usd(d.comments.c), `${d.comments.n} calls`),
  ].join("");
  const opus = /opus|fable/.test(d.model || "");
  $("#finBudget").innerHTML = `<h3>🔒 Budget har video: ${usd(d.budget)} (hard limit)</h3>
    <div class="small">Video kabhi is se zyada kharcha nahi karegi: ~72% banane ke liye, baaki hamesha finish (render + upload file) ke liye bacha rehta hai. Paisa khatam ho to jo bana hai usi se video poori hoti hai. Budget khatam hone par khud dobara try nahi hota.</div>
    ${opus && d.budget < 3 ? `<div class="small err" style="margin-top:6px">⚠ ${esc(d.model)} mehnga model hai: ${usd(d.budget)} mein video ki quality kam ho sakti hai. Settings → Video model → <b>Claude Sonnet 5.5</b> karo (aadhi qeemat) — ${usd(d.budget)} mein poori video aaram se banegi.</div>` : ""}`;
  // daily stacked
  const days = {}, kinds = new Set();
  for (const r of d.daily) { (days[r.day] = days[r.day] || {})[r.kind] = r.c; kinds.add(r.kind); }
  const KC = { run: "#ffd23f", review: "#5aa2ff", comments: "#8f7bff" };
  const max = Math.max(0.01, ...Object.values(days).map((o) => Object.values(o).reduce((a, b) => a + b, 0)));
  $("#finDaily").innerHTML = Object.entries(days).map(([day, o]) => {
    const tot = Object.values(o).reduce((a, b) => a + b, 0);
    return `<div class="hbar"><span class="lab">${day.slice(5)}</span><span class="bar" style="display:flex">${Object.entries(o).map(([k, c]) => `<i style="width:${(100 * c) / max}%;background:${KC[k] || "#aaa"};border-radius:0"></i>`).join("")}</span><b>${usd(tot)}</b></div>`;
  }).join("") + `<div class="legend"><span><b style="background:#ffd23f"></b>Video banana</span><span><b style="background:#5aa2ff"></b>Quality review</span><span><b style="background:#8f7bff"></b>Comments</span></div>` || `<p class="hint">Abhi koi kharcha nahi.</p>`;
  const KN = { build: "🎬 Video banana", finish: "📦 Budget khatam → finish", fix: "🔧 Review ke baad fix", review: "🧐 Quality review", comments: "💬 Comment replies" };
  $("#finKind").innerHTML = hbars(d.byKind.map((k) => ({ label: `${KN[k.k] || k.k} (${k.n})`, value: +k.c.toFixed(2), color: "#ffd23f" })), "").replace(/<b>([\d.KM]+)<\/b>/g, "<b>$$$1</b>");
  const ST = { failed: "❌", rejected: "✕", review: "🟡", published: "✅", scheduled: "🗓", approved: "🟣", ready_manual: "⬇", running: "⏳", queued: "🕒" };
  $("#finJobs").innerHTML = `<tr><td><b>Video</b></td><td><b>Kharcha</b></td><td><b>Runs/steps</b></td><td><b>Tokens</b></td></tr>` + d.jobs.map((j) => `
    <tr class="finrow" data-id="${j.id}" style="cursor:pointer"><td>${ST[j.status] || ""} #${j.id} ${esc((j.title || j.series).slice(0, 60))}${j.status === "failed" ? `<div class="small err">${esc((j.error || "").slice(0, 120))}</div>` : ""}</td>
      <td><b class="${j.cost > d.budget + 0.05 ? "err" : ""}">${usd(j.cost)}</b><div class="small hint">of ${usd(d.budget)}</div></td><td>${j.runs} / ${j.steps}</td>
      <td class="small">in ${num(j.tin)} · out ${num(j.tout)}<br>cache read ${num(j.tcr)} · write ${num(j.tcw)}</td></tr>
    <tr class="hidden" id="fin-${j.id}"><td colspan="4"></td></tr>`).join("");
  $$(".finrow").forEach((r) => (r.onclick = async () => {
    const box = $(`#fin-${r.dataset.id}`);
    if (!box.classList.contains("hidden")) return box.classList.add("hidden");
    const steps = await api(`/api/finance/job/${r.dataset.id}`);
    box.firstElementChild.innerHTML = `<div class="mono small" style="max-height:340px;overflow:auto">${steps.map((s) =>
      s.kind === "run" ? `<b>── Run ${s.run} total: ${usd(s.cost_usd)} (${esc(s.note)})</b>`
      : `${esc(s.created_at.slice(11, 19))} ${esc(s.kind)}${s.run ? " r" + s.run : ""}${s.step ? " #" + s.step : ""} ${esc(s.note)} · in ${num(s.input_tokens)} out ${num(s.output_tokens)} cache ${num(s.cache_read)}/${num(s.cache_write)} · ~${usd(s.cost_usd)}`).join("\n")}</div>`;
    box.classList.remove("hidden");
  }));
}
