import * as store from "./lib/store.js";
import { Watch, activeKcalPerMin, hrZone, bleSupported } from "./lib/watch.js";
import { scanBarcode, lookupBarcode } from "./lib/barcode.js";
import { analyzeFoodPhoto, analyzeFoodText, generateWorkout, UserError } from "./lib/claude.js";
import { scaleFood, sumItems, suggestGoals, buildSteps, estimateWorkoutKcal } from "./lib/nutrition.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const r0 = (n) => Math.round(+n || 0);
const r1 = (n) => Math.round((+n || 0) * 10) / 10;
const fmtDate = (d = new Date()) => d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/* ---------- toast ---------- */
let toastTimer;
function hideToast() {
  const t = $("#toast");
  t.className = "toast";
  t.style.pointerEvents = "none"; // a faded toast must not catch taps
}
function toast(msg, { error = false, action, ms = 2600 } = {}) {
  const t = $("#toast");
  t.className = "toast show" + (error ? " err" : "");
  t.textContent = msg;
  t.style.pointerEvents = action ? "auto" : "none";
  if (action) {
    const b = document.createElement("button");
    b.textContent = action.label;
    b.style.cssText = "margin-left:12px;background:none;border:0;font-weight:700;color:inherit;text-decoration:underline;min-height:32px";
    b.onclick = () => { b.onclick = null; action.run(); hideToast(); };
    t.append(b);
  }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, action ? 5000 : ms);
}
const showError = (err) => {
  console.error(err);
  toast(err instanceof UserError ? err.message : (err?.message || "Something went wrong"), { error: true, ms: 4200 });
};

async function withLoading(btn, fn) {
  btn.classList.add("loading"); btn.disabled = true;
  try { return await fn(); } catch (e) { showError(e); } finally { btn.classList.remove("loading"); btn.disabled = false; }
}

/* ---------- navigation ---------- */
function go(tab) {
  $$(".view").forEach((v) => (v.hidden = v.dataset.view !== tab));
  $$(".tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  if (tab !== "food") stopScan();
  window.scrollTo({ top: 0 });
}
$$(".tab").forEach((b) => (b.onclick = () => go(b.dataset.tab)));
$$("[data-go]").forEach((b) => (b.onclick = () => {
  go(b.dataset.go);
  if (b.dataset.mode) setFoodMode(b.dataset.mode);
}));

/* ---------- today ---------- */
const RING = 2 * Math.PI * 52;
function renderSummary() {
  const p = store.profile();
  const t = store.totals();
  t.burned += r0(pendingKcal); // real watch calories not yet saved
  const budget = p.kcalGoal + t.burned;
  const left = budget - t.eaten;
  $("#todayLabel").textContent = fmtDate();
  $("#remainingNum").textContent = Math.abs(left).toLocaleString();
  $("#remainingLabel").textContent = left >= 0 ? "kcal left" : "kcal over";
  $("#goalNum").textContent = p.kcalGoal.toLocaleString();
  $("#eatenNum").textContent = t.eaten.toLocaleString();
  $("#burnedNum").textContent = t.burned.toLocaleString();
  const frac = budget > 0 ? Math.min(1, t.eaten / budget) : 1;
  const ring = $("#ringFill");
  ring.style.strokeDashoffset = RING * (1 - frac);
  ring.classList.toggle("over", left < 0);

  $("#proteinTxt").textContent = `${r0(t.protein)} / ${p.proteinGoal} g`;
  $("#proteinBar").style.width = Math.min(100, (t.protein / p.proteinGoal) * 100) + "%";
  // carbs/fat bars use a typical split of the calorie goal as their reference
  const carbRef = (p.kcalGoal * 0.45) / 4, fatRef = (p.kcalGoal * 0.3) / 9;
  $("#carbsTxt").textContent = `${r0(t.carbs)} g`;
  $("#carbsBar").style.width = Math.min(100, (t.carbs / carbRef) * 100) + "%";
  $("#fatTxt").textContent = `${r0(t.fat)} g`;
  $("#fatBar").style.width = Math.min(100, (t.fat / fatRef) * 100) + "%";
}
function renderLog() {
  const entries = [...store.todayEntries()].reverse();
  $("#logEmpty").hidden = entries.length > 0;
  $("#logCount").textContent = entries.length ? `${entries.length} item${entries.length > 1 ? "s" : ""}` : "";
  $("#logList").innerHTML = entries.map((e) => {
    const time = new Date(e.time).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    const isFood = e.type === "food";
    const sub = isFood ? `${time} · ${r0(e.protein)}g protein${e.detail ? " · " + e.detail : ""}` : `${time} · ${e.detail}`;
    return `<li>
      <span class="badge ${isFood ? "" : "workout"}">${isFood ? "🍽" : "🔥"}</span>
      <span class="meta"><b>${esc(e.name)}</b><span>${esc(sub)}</span></span>
      <span class="kcal ${isFood ? "" : "neg"}">${isFood ? "" : "−"}${e.kcal}</span>
      <button class="del" data-del="${esc(e.id)}" aria-label="Delete ${esc(e.name)}">×</button>
    </li>`;
  }).join("");
}
const renderToday = () => { renderSummary(); renderLog(); };
$("#logList").addEventListener("click", (ev) => {
  const id = ev.target.closest("[data-del]")?.dataset.del;
  if (!id) return;
  const removed = store.removeEntry(id);
  if (removed) toast(`Removed ${removed.name}`, { action: { label: "Undo", run: () => store.restoreEntry(removed) } });
});
store.onChange(renderToday);

/* ---------- food ---------- */
function setFoodMode(mode) {
  $$(".seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.foodMode === mode));
  $$(".food-pane").forEach((p) => (p.hidden = p.dataset.pane !== mode));
  $("#foodResult").innerHTML = "";
  if (mode !== "barcode") stopScan();
}
$$(".seg-btn").forEach((b) => (b.onclick = () => setFoodMode(b.dataset.foodMode)));

// Barcode
let scanAbort = null;
function stopScan() {
  scanAbort?.abort(); scanAbort = null;
  $("#scannerIdle").hidden = false;
}
$("#startScanBtn").onclick = async () => {
  if (!navigator.mediaDevices?.getUserMedia) return toast("Camera isn't available here. Type the barcode instead.", { error: true });
  stopScan();
  const ctl = (scanAbort = new AbortController());
  $("#scannerIdle").hidden = true;
  $("#foodResult").innerHTML = "";
  try {
    const code = await scanBarcode($("#scanVideo"), ctl.signal);
    if (scanAbort === ctl) stopScan();
    if (code) { navigator.vibrate?.(60); await showProduct(code); }
  } catch (e) {
    stopScan();
    showError(e.name === "NotAllowedError" ? new UserError("Camera permission was denied. Allow it in your browser settings.") : e);
  }
};
$("#manualBarcodeForm").onsubmit = async (e) => {
  e.preventDefault();
  const code = $("#manualBarcode").value.replace(/\D/g, "");
  if (code.length < 6) return toast("Enter the full barcode number", { error: true });
  await withLoading(e.submitter || $("#manualBarcodeForm button"), () => showProduct(code));
};

async function showProduct(code) {
  const out = $("#foodResult");
  out.innerHTML = `<div class="card"><div class="skeleton" style="width:60%"></div><div class="skeleton"></div><div class="skeleton" style="width:40%"></div></div>`;
  let p;
  try { p = await lookupBarcode(code); } catch (e) { out.innerHTML = ""; throw e; }
  if (!p || !p.hasNutrition) {
    out.innerHTML = `<div class="card result"><h3 style="margin:0 0 6px">${p ? esc(p.name) : "Product not found"}</h3>
      <p class="muted">${p ? "This product has no nutrition info yet." : `No match for barcode ${esc(code)}.`} Try the <b>Photo</b> or <b>Describe</b> tab instead.</p></div>`;
    return;
  }
  out.innerHTML = `<div class="card result">
    <div class="result-head">
      ${p.image ? `<img src="${esc(p.image)}" alt="" referrerpolicy="no-referrer">` : ""}
      <div><h3>${esc(p.name)}</h3><span class="muted">${esc(p.brand)}${p.servingLabel ? " · serving " + esc(p.servingLabel) : ""}</span></div>
    </div>
    <div class="nutri" id="prodNutri"></div>
    <div class="row">
      <label style="flex:1" class="muted">Amount (g)<input type="number" id="prodGrams" min="1" max="5000" value="${r0(p.servingGrams || 100)}" inputmode="decimal"></label>
      ${p.servingGrams ? `<button class="btn" id="prodServing" type="button">1 serving</button>` : ""}
    </div>
    <button class="btn primary wide" id="prodAdd">Add to today</button>
  </div>`;
  const grams = () => Math.max(0, +$("#prodGrams").value || 0);
  const paint = () => { $("#prodNutri").innerHTML = nutriHTML(scaleFood(p.per100, grams())); };
  paint();
  $("#prodGrams").oninput = paint;
  $("#prodServing")?.addEventListener("click", () => { $("#prodGrams").value = p.servingGrams; paint(); });
  $("#prodAdd").onclick = () => {
    const g = grams();
    if (!g) return toast("Enter an amount", { error: true });
    const v = scaleFood(p.per100, g);
    store.addEntry({ type: "food", name: p.name, detail: `${r0(g)} g`, ...v });
    toast(`Added ${p.name} · ${r0(v.kcal)} kcal`);
    out.innerHTML = ""; $("#manualBarcode").value = "";
  };
}

function nutriHTML(v) {
  return `<div><b>${r0(v.kcal)}</b><span>kcal</span></div><div class="p"><b>${r1(v.protein)}</b><span>protein g</span></div>
    <div><b>${r1(v.carbs)}</b><span>carbs g</span></div><div><b>${r1(v.fat)}</b><span>fat g</span></div>`;
}

// Photo
let photoB64 = null;
$("#photoInput").onchange = async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const { b64, url } = await shrinkImage(file, 1024);
    photoB64 = b64;
    $("#photoPreview").src = url; $("#photoPreview").hidden = false; $("#photoPrompt").hidden = true;
    $("#analyzePhotoBtn").disabled = false;
    $("#foodResult").innerHTML = "";
  } catch { toast("Couldn't read that image", { error: true }); }
};
$("#analyzePhotoBtn").onclick = (e) => withLoading(e.currentTarget, async () => {
  showAIPending();
  try { renderAIFood(await analyzeFoodPhoto(store.profile().apiKey, photoB64, $("#photoNote").value.trim())); }
  catch (err) { $("#foodResult").innerHTML = ""; throw err; }
});
$("#describeBtn").onclick = (e) => {
  const text = $("#describeInput").value.trim();
  if (!text) return toast("Describe what you ate first", { error: true });
  return withLoading(e.currentTarget, async () => {
    showAIPending();
    try { renderAIFood(await analyzeFoodText(store.profile().apiKey, text)); }
    catch (err) { $("#foodResult").innerHTML = ""; throw err; }
  });
};

function showAIPending() {
  $("#foodResult").innerHTML = `<div class="card"><p class="muted" style="margin:0 0 6px">✦ Claude is looking at your food…</p>
    <div class="skeleton" style="width:70%"></div><div class="skeleton"></div><div class="skeleton" style="width:50%"></div></div>`;
}

function renderAIFood(r) {
  const out = $("#foodResult");
  if (!r.items?.length) {
    out.innerHTML = `<div class="card result"><h3 style="margin:0 0 6px">No food found</h3><p class="muted">${esc(r.notes)}</p></div>`;
    return;
  }
  out.innerHTML = `<div class="card result">
    <div class="result-head" style="justify-content:space-between"><h3>${esc(r.meal_name)}</h3><span class="confidence">${esc(r.confidence)} confidence</span></div>
    <div class="nutri" id="aiNutri"></div>
    <div id="aiItems">${r.items.map((it, i) => `<label class="item-row">
      <input type="checkbox" checked data-i="${i}">
      <span class="meta"><b>${esc(it.name)}</b><span>${esc(it.portion)} · ~${r0(it.grams)} g · ${r1(it.protein_g)}g protein</span></span>
      <span class="k">${r0(it.calories)}</span></label>`).join("")}</div>
    <label class="muted">Portion size <b id="portionVal">100%</b>
      <input type="range" id="portion" min="25" max="200" step="25" value="100"></label>
    ${r.notes ? `<p class="hint">${esc(r.notes)}</p>` : ""}
    <button class="btn primary wide" id="aiAdd">Add to today</button>
  </div>`;
  const pick = () => {
    const m = +$("#portion").value / 100;
    const sel = $$("#aiItems input:checked").map((c) => r.items[+c.dataset.i]);
    return { sel, v: sumItems(sel, m), m };
  };
  const paint = () => { const { v, m } = pick(); $("#aiNutri").innerHTML = nutriHTML(v); $("#portionVal").textContent = `${r0(m * 100)}%`; };
  paint();
  out.querySelector(".result").addEventListener("input", paint);
  $("#aiAdd").onclick = () => {
    const { sel, v, m } = pick();
    if (!sel.length) return toast("Select at least one item", { error: true });
    const name = sel.length === r.items.length ? r.meal_name : sel.map((s) => s.name).join(", ");
    store.addEntry({ type: "food", name, detail: m !== 1 ? `${r0(m * 100)}% portion` : "AI estimate", ...v });
    toast(`Added ${name} · ${r0(v.kcal)} kcal`);
    out.innerHTML = "";
    resetPhoto();
  };
}

function resetPhoto() {
  photoB64 = null;
  $("#photoInput").value = ""; $("#photoPreview").hidden = true; $("#photoPrompt").hidden = false;
  $("#analyzePhotoBtn").disabled = true; $("#photoNote").value = ""; $("#describeInput").value = "";
}

async function shrinkImage(file, max) {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  const url = c.toDataURL("image/jpeg", 0.85);
  return { url, b64: url.split(",")[1] };
}

/* ---------- coach ---------- */
$$(".chips").forEach((group) => group.addEventListener("click", (e) => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  $$(".chip", group).forEach((c) => c.classList.toggle("active", c === chip));
}));
const chipVal = (name) => $(`[data-chip="${name}"] .chip.active`)?.textContent ?? "";
$("#minutesInput").oninput = (e) => ($("#minutesVal").textContent = e.target.value);

$("#generateBtn").onclick = (e) => withLoading(e.currentTarget, async () => {
  const minutes = +$("#minutesInput").value;
  $("#workoutOut").innerHTML = `<div class="card"><p class="muted" style="margin:0 0 6px">✦ Claude is designing your workout…</p>
    <div class="skeleton" style="width:50%"></div><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton" style="width:70%"></div></div>`;
  $("#workoutOut").scrollIntoView({ behavior: "smooth", block: "start" });
  try {
    const w = await generateWorkout(store.profile().apiKey, {
      goal: chipVal("goal"), minutes, equipment: chipVal("equipment"),
      level: chipVal("level"), notes: $("#coachNotes").value.trim(), profile: store.profile(), todayTotals: store.totals(),
    });
    renderWorkout({ ...w, minutes }); // keep the length it was generated for, even if the slider moves later
  } catch (err) { $("#workoutOut").innerHTML = ""; throw err; }
});

function exLine(x) {
  const amount = x.work_seconds > 0 ? `${x.sets} × ${x.work_seconds}s` : `${x.sets} × ${x.reps}`;
  return `${amount}${x.rest_seconds ? ` · rest ${x.rest_seconds}s` : ""}`;
}
function renderWorkout(w) {
  let n = 0;
  const sec = (title, list) => list.length ? `<div class="wk-section">${title}</div>` + list.map((x) =>
    `<div class="ex"><span class="n">${++n}</span><div><b>${esc(x.name)}</b><small>${esc(exLine(x))}</small><small>${esc(x.cue)}</small></div></div>`).join("") : "";
  $("#workoutOut").innerHTML = `<div class="card workout">
    <h2>${esc(w.title)}</h2><p class="muted" style="margin:0">${esc(w.summary)}</p>
    <div class="wk-meta"><span class="pill">${w.minutes} min</span><span class="pill ember">~${r0(w.estimated_calories)} kcal</span><span class="pill">${esc(w.target_zone)}</span></div>
    <button class="btn primary wide" id="startWorkout">▶ Start workout</button>
    ${sec("Warm-up", w.warmup)}${sec("Workout", w.main)}${sec("Cool-down", w.cooldown)}
    <button class="btn ghost wide" id="regenWorkout">Make another</button>
  </div>`;
  $("#startWorkout").onclick = () => startPlayer(w);
  $("#regenWorkout").onclick = () => $("#generateBtn").click();
  $("#workoutOut").scrollIntoView({ behavior: "smooth", block: "start" });
}

/* workout player */
const TRING = 2 * Math.PI * 54;
let player = null;
function startPlayer(w) {
  const steps = buildSteps(w);
  if (!steps.length) return toast("That workout has no exercises", { error: true });
  player = { w, steps, i: 0, left: 0, activeMs: 0, lastTick: Date.now(), realStart: realKcal, startedWithWatch: watch.isReal, timer: null, paused: false };
  $("#coachForm").hidden = true;
  showStep();
  player.timer = setInterval(tick, 1000);
  try { navigator.wakeLock?.request("screen").then((l) => (player && (player.lock = l))).catch(() => {}); } catch { /* optional */ }
  window.scrollTo({ top: 0 });
}
function showStep() {
  const s = player.steps[player.i];
  player.left = s.seconds;
  const next = player.steps.slice(player.i + 1).find((t) => t.kind === "work");
  const rest = s.kind === "rest";
  const timed = s.seconds > 0;
  // Primary button: "Done" when you're counting reps, otherwise Pause/Resume.
  const primary = timed ? "pause" : "next";
  const nextBtn = rest ? "Skip rest" : timed ? "Skip" : "Done ✓";
  const pauseBtn = player.paused ? "Resume" : "Pause";
  $("#workoutOut").innerHTML = `<div class="card player">
    <div class="step">${esc(s.phase)} · ${player.i + 1} of ${player.steps.length}</div>
    <div class="wk-progress"><i style="width:${(player.i / player.steps.length) * 100}%"></i></div>
    <h2>${rest ? "Rest" : esc(s.x.name)}</h2>
    <div class="cue">${rest ? "Breathe. Shake it out." : `Set ${s.set} of ${s.sets}<br>${esc(s.x.cue)}`}</div>
    ${timed ? `<div class="timer-ring ${rest ? "rest" : ""}"><svg viewBox="0 0 120 120"><circle class="track" cx="60" cy="60" r="54"/><circle class="prog" id="pRing" cx="60" cy="60" r="54" stroke-dasharray="${TRING}" stroke-dashoffset="0"/></svg>
      <div class="timer" id="pTimer">${fmt(s.seconds)}</div></div>`
      : `<div class="timer-ring"><svg viewBox="0 0 120 120"><circle class="track" cx="60" cy="60" r="54"/></svg>
      <div class="timer"><div><span class="reps-big">${esc(s.x.reps || "—")}</span><small>reps</small></div></div></div>`}
    ${next ? `<div class="next-up"><span>Next up</span><b>${esc(next.x.name)}</b></div>` : `<div class="next-up"><span>Next up</span><b>Finish line 🔥</b></div>`}
    <div class="player-stats"><div><b id="pHr">${watch.bpm || "--"}</b><span>bpm</span></div><div><b id="pKcal">0</b><span>kcal</span></div><div><b id="pElapsed">0:00</b><span>elapsed</span></div></div>
    <div class="spacer"></div>
    <div class="player-actions">
      <button class="btn ${primary === "pause" ? "primary" : ""}" id="pPause">${pauseBtn}</button>
      <button class="btn ${primary === "next" ? "primary" : ""}" id="pNext">${nextBtn}</button>
    </div>
    <button class="btn ghost wide" id="pEnd">Finish workout</button>
  </div>`;
  $("#pPause").onclick = () => { player.paused = !player.paused; $("#pPause").textContent = player.paused ? "Resume" : "Pause"; };
  $("#pNext").onclick = advance;
  $("#pEnd").onclick = () => finishWorkout(false);
  updatePlayerStats();
}
function playerKcal() {
  const fromWatch = realKcal - player.realStart;
  if (player.startedWithWatch) return { kcal: fromWatch, watchKcal: fromWatch };
  // No watch at the start: Claude's estimate by time, but never less than what a watch connected mid-way measured.
  const est = estimateWorkoutKcal(player.w.estimated_calories, player.w.minutes, player.activeMs / 60000);
  return { kcal: Math.max(est, fromWatch), watchKcal: fromWatch };
}
function updatePlayerStats() {
  if (!player || !$("#pKcal")) return;
  $("#pKcal").textContent = r0(playerKcal().kcal);
  $("#pElapsed").textContent = fmt(Math.floor(player.activeMs / 1000));
  $("#pHr").textContent = watch.bpm || "--";
}
function tick() {
  if (!player) return;
  const now = Date.now();
  if (!player.paused) player.activeMs += now - player.lastTick;
  player.lastTick = now;
  updatePlayerStats();
  const s = player.steps[player.i];
  if (player.paused || !s.seconds) return;
  player.left -= 1;
  $("#pTimer").textContent = fmt(Math.max(0, player.left));
  $("#pRing").style.strokeDashoffset = TRING * (1 - Math.max(0, player.left) / s.seconds);
  if (player.left <= 3 && player.left > 0) navigator.vibrate?.(40);
  if (player.left <= 0) { navigator.vibrate?.([120, 60, 120]); advance(); }
}
function advance() {
  if (!player) return;
  if (player.i >= player.steps.length - 1) return finishWorkout(true);
  player.i += 1; showStep();
}
function finishWorkout(completed) {
  const { kcal, watchKcal } = playerKcal();
  const mins = Math.max(1, Math.round(player.activeMs / 60000));
  clearInterval(player.timer);
  player.lock?.release?.();
  const source = watchKcal > 0 ? (player.startedWithWatch ? "from watch" : "watch + estimate") : "estimated";
  if (r0(kcal) >= 1) store.addEntry({ type: "workout", name: player.w.title, detail: `${mins} min · ${source}`, kcal, watchKcal });
  player = null;
  $("#coachForm").hidden = false;
  $("#workoutOut").innerHTML = `<div class="card center result"><div style="font-size:44px">🔥</div>
    <h2 style="font:700 22px 'Space Grotesk',sans-serif;margin:6px 0">${completed ? "Workout complete!" : "Nice effort!"}</h2>
    <p class="muted">${mins} min · ${r0(kcal)} kcal burned</p>
    <button class="btn primary wide" id="backToday">See today</button></div>`;
  $("#backToday").onclick = () => go("today");
}

/* ---------- watch ---------- */
const watch = new Watch();
// sessionKcal is shown on screen (includes demo); realKcal/pendingKcal only ever come from a real device.
let sessionKcal = 0, realKcal = 0, pendingKcal = 0, lastSample = 0, hrSum = 0, hrCount = 0;

watch.addEventListener("hr", ({ detail: { bpm } }) => {
  const now = Date.now();
  if (bpm && lastSample) {
    const dtMin = Math.min(5000, now - lastSample) / 60000; // cap gaps so dropouts don't inflate burn
    const k = activeKcalPerMin(bpm, store.profile()) * dtMin;
    sessionKcal += k;
    if (watch.isReal) { realKcal += k; pendingKcal += k; }
  }
  lastSample = bpm ? now : 0;
  if (bpm) { hrSum += bpm; hrCount += 1; }
  $("#hrBig").textContent = bpm || "--";
  $("#hrChipVal").textContent = bpm || "--";
  $("#sessionKcal").textContent = sessionKcal < 10 ? r1(sessionKcal) : r0(sessionKcal);
  $("#avgHr").textContent = hrCount ? r0(hrSum / hrCount) : "—";
  const z = bpm ? hrZone(bpm, store.profile().age) : null;
  $("#zoneVal").textContent = z ? z.name : "—";
  $("#zoneLbl").textContent = z ? `Zone ${z.n}` : "Zone";
  $$("#zoneBar i").forEach((el, i) => el.classList.toggle("on", !!z && i < z.n));
  $("#hrHeart").classList.toggle("on", !!bpm);
  if (bpm) $("#hrHeart").style.setProperty("--beat", `${60 / bpm}s`);
  if (watch.isReal) renderSummary();
});
watch.addEventListener("status", ({ detail: { text, connected } }) => {
  const st = $("#watchStatus");
  st.innerHTML = watch.isDemo ? `<span class="demo-badge">DEMO</span> Simulated heart rate` : esc(text) + (watch.battery != null && connected ? ` · 🔋 ${watch.battery}%` : "");
  $("#hrChip").hidden = !connected;
  const cb = $("#connectBtn");
  cb.textContent = connected && !watch.isDemo ? "Disconnect" : "Connect watch";
  cb.classList.toggle("primary", !(connected && !watch.isDemo));
  cb.classList.toggle("ghost", connected && !watch.isDemo);
  $("#demoBtn").hidden = connected && !watch.isDemo;
  $("#demoBtn").textContent = watch.isDemo ? "Stop demo" : "Try demo heart rate";
  $("#demoNote").hidden = !watch.isDemo;
  if (!connected) flushKcal();
});
watch.addEventListener("battery", ({ detail: { level } }) => {
  if (watch.isReal) $("#watchStatus").textContent = `Connected to ${watch.name} · 🔋 ${level}%`;
});

function flushKcal() {
  if (pendingKcal >= 0.5) { const k = pendingKcal; pendingKcal = 0; store.addActiveKcal(k); }
}
setInterval(flushKcal, 15000);
document.addEventListener("visibilitychange", () => document.hidden && flushKcal());

$("#connectBtn").onclick = async (e) => {
  if (watch.isReal) return watch.disconnect();
  await withLoading(e.currentTarget, async () => {
    try { await watch.connect(); toast(`Connected to ${watch.name}`); }
    catch (err) {
      if (err.name === "NotFoundError") { $("#watchStatus").textContent = "Not connected"; return; } // user closed picker
      throw err;
    }
  });
};
$("#demoBtn").onclick = () => (watch.isDemo ? watch.disconnect() : watch.startDemo());
$("#hrChip").onclick = () => go("watch");
if (!bleSupported()) $("#watchStatus").textContent = "Bluetooth isn't available in this browser. See “Which watches work?” below.";

/* ---------- settings & welcome ---------- */
const dlg = $("#settings"), form = $("#settingsForm");
function openSettings() {
  const p = store.profile();
  for (const el of form.elements) if (el.name && el.name in p) el.value = p[el.name];
  dlg.showModal();
}
$("#settingsBtn").onclick = openSettings;
$("#suggestGoalsBtn").onclick = () => {
  const f = Object.fromEntries(new FormData(form));
  const p = { weight: +f.weight, height: +f.height, age: +f.age, sex: f.sex };
  if (!p.weight || !p.height || !p.age) return toast("Fill in weight, height and age first", { error: true });
  const g = suggestGoals(p);
  form.kcalGoal.value = g.kcalGoal; form.proteinGoal.value = g.proteinGoal;
};
form.addEventListener("submit", (e) => {
  if (e.submitter?.value !== "save") return;
  if (!form.checkValidity()) { e.preventDefault(); form.reportValidity(); return; }
  const f = Object.fromEntries(new FormData(form));
  store.updateProfile({
    weight: +f.weight, height: +f.height, age: +f.age, sex: f.sex,
    kcalGoal: +f.kcalGoal, proteinGoal: +f.proteinGoal, apiKey: f.apiKey.trim(),
  });
  toast("Settings saved");
});
$("#welcome").addEventListener("close", () => { if ($("#welcome").returnValue === "setup") openSettings(); });

/* ---------- boot ---------- */
renderToday();
let shownDate = fmtDate();
setInterval(() => { if (fmtDate() !== shownDate) { shownDate = fmtDate(); renderToday(); } }, 60000); // new day after midnight
try {
  if (!localStorage.getItem("ember:onboarded")) {
    localStorage.setItem("ember:onboarded", "1");
    setTimeout(() => $("#welcome").showModal(), 300);
  }
} catch { /* storage blocked: skip first-run welcome */ }
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
