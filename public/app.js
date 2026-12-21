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
window.onhashchange = tab;

function jobCard(j) {
  const m = j.meta || {};
  const media = j.has_video
    ? `<video src="/media/${j.id}.mp4" controls preload="metadata" playsinline></video>`
    : `<div class="ph">${j.status === "running" ? "⏳ Claude video bana raha hai…<br><small>20–60 min</small>" : j.status === "failed" ? "❌ " + esc((j.error || "").slice(0, 160)) : "🎬"}</div>`;
  const rv = j.review ? (() => { try { const r = JSON.parse(j.review); return `<div class="small">Quality: ${r.score}/10 ${r.pass ? "✓" : "⚠ " + esc(r.issues.slice(0, 2).join("; "))}</div>`; } catch { return ""; } })() : "";
  const stats = j.views != null ? `<div class="small">👁 ${j.views} views · ❤ ${j.likes || 0}</div>` : "";
  const votes = j.votes ? `<div class="small">Votes: A ${j.votes.A} · B ${j.votes.B}</div>` : "";
  const pub = j.publish_at ? `<div class="small">Post: ${fmt(j.publish_at)}</div>` : "";
  const btn = [];
  if (j.status === "review") btn.push(`<button data-a="approve">✓ Approve</button>`, `<button class="ghost" data-a="publish_now">Post now</button>`, `<button class="ghost" data-a="retry">↻ Dobara</button>`, `<button class="ghost" data-a="reject">✕</button>`);
  if (j.status === "running" || j.status === "queued") btn.push(`<button class="ghost" data-a="cancel">Cancel</button>`);
  if (j.status === "failed") btn.push(`<button data-a="retry">↻ Dobara banao</button>`);
  if (j.has_video) btn.push(`<a class="small" href="/media/${j.id}.mp4?dl=1">⬇ Download</a>`);
  if (j.status === "ready_manual") btn.push(`<button class="ghost small" data-a="mark_published">Upload kar di ✓</button>`);
  btn.push(`<button class="ghost small" data-log="${j.id}">Log</button>`);
  return `<div class="card job" data-id="${j.id}">
    ${media}
    <div class="row between"><span class="badge st-${j.status}">${STATUS[j.status] || j.status}</span><span class="small">#${j.id} · ${j.series}${j.format ? " · " + j.format : ""} · $${(j.cost_usd || 0).toFixed(2)}</span></div>
    <div class="title">${esc(m.title || j.topic || "(Claude topic chunega)")}</div>
    ${m.choices ? `<div class="small">A: ${esc(m.choices.A)} · B: ${esc(m.choices.B)}</div>` : ""}
    ${votes}${pub}${stats}${rv}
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
  $$("#jobs [data-log]").forEach((b) => (b.onclick = async () => {
    $("#logPre").textContent = await (await fetch(`/api/jobs/${b.dataset.log}/log`)).text() || "(abhi khaali)";
    $("#logDlg").showModal();
  }));

  // comments
  $("#autoComments").checked = st.auto_comments === "1";
  $("#cInt").textContent = st.comment_interval_min;
  $("#commentsTable").innerHTML = S.comments.map((c) => `<tr><td>${c.platform === "youtube" ? "▶️" : "📸"}</td><td><b>${esc(c.author)}</b>: ${esc(c.text)}</td><td>${c.action === "reply" ? "↩ " + esc(c.reply) : c.action === "remove" ? "🚫 hidden" : c.action}</td><td class="small">${c.vote !== "none" && c.vote ? "Vote " + c.vote : ""}</td></tr>`).join("") || "<tr><td>Abhi koi comment handle nahi hua.</td></tr>";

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
    const names = { ffmpeg: "ffmpeg", python_voice: "Voice + captions (Python)", voice_model: "Kokoro voice model", chrome: "Render browser",
      hyperframes_skills: "HyperFrames skills", claude_key: "Claude API key", zernio_key: "Zernio API key", zernio_accounts: "Zernio accounts" };
    $("#health").innerHTML = Object.entries(h.checks).map(([k, v]) => `${v === "checking" ? "⏳" : v ? "✅" : "❌"} ${names[k] || k}${v === "checking" ? " (checking, refresh in a minute)" : ""}`).join("<br>") +
      `<br>💾 Disk free: ${h.disk_free} (used ${h.disk_used})`;
  } catch {}
}

async function boot() {
  loadHealth();
  $("#app").classList.remove("hidden");
  tab();
  await refresh();
  setInterval(refresh, 10000);
}
addFullAutoBox();
fetch("/api/state").then((r) => (r.status === 401 ? showLogin() : boot()));
