// Local-only persistence. Everything lives in this browser's localStorage.
const KEY = "ember:v1";

const DEFAULT_PROFILE = {
  weight: 75, height: 175, age: 30, sex: "m",
  kcalGoal: 2200, proteinGoal: 140, apiKey: "",
  // US visitors start in lb and ft/in, everyone else in kg and cm
  equipment: ["None"], machines: [], customEquipment: [],
  units: typeof navigator !== "undefined" && navigator.language === "en-US" ? "lb" : "kg", goalWeight: null,
};

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    const data = raw ? JSON.parse(raw) : {};
    return { profile: { ...DEFAULT_PROFILE, ...data.profile }, days: data.days || {}, weights: data.weights || [], favorites: data.favorites || [] };
  } catch {
    return { profile: { ...DEFAULT_PROFILE }, days: {}, weights: [], favorites: [] };
  }
}

const state = load();
const listeners = new Set();

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode / quota: keep in memory */ }
  listeners.forEach((fn) => fn());
}

export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function today() {
  const k = dayKey();
  state.days[k] ??= { entries: [] };
  return state.days[k];
}

export const profile = () => state.profile;
export const onChange = (fn) => listeners.add(fn);

export function updateProfile(patch) {
  Object.assign(state.profile, patch);
  save();
}

/** entry: {type:'food'|'workout', name, kcal, protein, carbs, fat, detail} */
export function addEntry(entry) {
  const clean = {
    id: crypto.randomUUID?.() ?? String(Date.now() + Math.random()),
    time: Date.now(),
    type: entry.type,
    name: String(entry.name || "Item").slice(0, 120),
    detail: String(entry.detail || "").slice(0, 160),
    kcal: Math.max(0, Math.round(+entry.kcal || 0)),
    protein: Math.max(0, +(+entry.protein || 0).toFixed(1)),
    carbs: Math.max(0, +(+entry.carbs || 0).toFixed(1)),
    fat: Math.max(0, +(+entry.fat || 0).toFixed(1)),
    // part of kcal already counted live from the watch, so totals don't count it twice
    watchKcal: Math.min(Math.max(0, Math.round(+entry.watchKcal || 0)), Math.round(+entry.kcal || 0)),
  };
  today().entries.push(clean);
  save();
  return clean;
}

export function removeEntry(id) {
  const t = today();
  const i = t.entries.findIndex((e) => e.id === id);
  if (i < 0) return null;
  const [removed] = t.entries.splice(i, 1);
  save();
  return removed;
}

export function restoreEntry(entry) {
  if (today().entries.some((e) => e.id === entry.id)) return;
  today().entries.push(entry);
  today().entries.sort((a, b) => a.time - b.time);
  save();
}

/** Live watch calories accumulate into the day separately from logged workouts. */
export function addActiveKcal(kcal) {
  const t = today();
  t.watchKcal = (t.watchKcal || 0) + kcal;
  save();
}

/** Pure: totals for one day record. */
export function sumDay(day) {
  const sum = { eaten: 0, protein: 0, carbs: 0, fat: 0, burned: day?.watchKcal || 0 };
  for (const e of day?.entries ?? []) {
    if (e.type === "food") {
      sum.eaten += e.kcal; sum.protein += e.protein; sum.carbs += e.carbs; sum.fat += e.fat;
    } else {
      sum.burned += e.kcal - (e.watchKcal || 0);
    }
  }
  sum.burned = Math.round(sum.burned);
  return sum;
}

export const totals = () => sumDay(state.days[dayKey()]);
export const todayEntries = () => state.days[dayKey()]?.entries ?? [];

export const allDays = () => state.days;

/* ---------- weigh-ins: [{date, kg}] sorted by date, one per day ---------- */
export const weights = () => state.weights;

export function logWeight(kg, date = dayKey()) {
  kg = Math.round(+kg * 10) / 10;
  if (!(kg > 0)) return;
  state.weights = state.weights.filter((w) => w.date !== date);
  state.weights.push({ date, kg });
  state.weights.sort((a, b) => a.date.localeCompare(b.date));
  state.profile.weight = state.weights.at(-1).kg; // the latest weigh-in drives calorie maths
  save();
}

export function removeWeight(date) {
  const i = state.weights.findIndex((w) => w.date === date);
  if (i < 0) return null;
  const [removed] = state.weights.splice(i, 1);
  if (state.weights.length) state.profile.weight = state.weights.at(-1).kg;
  save();
  return removed;
}

/* ---------- favorite exercises: [{name, sets, reps, work_seconds, rest_seconds, cue, added}] ---------- */
const favKey = (name) => String(name || "").trim().toLowerCase();
export const favorites = () => state.favorites;
export const isFavorite = (name) => state.favorites.some((f) => favKey(f.name) === favKey(name));

/** Star or unstar an exercise (matched by name). Returns true when it is now a favorite. */
export function toggleFavorite(ex) {
  const k = favKey(ex.name);
  if (!k) return false;
  const i = state.favorites.findIndex((f) => favKey(f.name) === k);
  if (i >= 0) state.favorites.splice(i, 1);
  else state.favorites.push({
    name: String(ex.name).slice(0, 80), cue: String(ex.cue || "").slice(0, 160), reps: String(ex.reps || "").slice(0, 30),
    sets: Math.max(1, Math.min(10, ex.sets | 0 || 3)), work_seconds: Math.max(0, Math.min(600, ex.work_seconds | 0)),
    rest_seconds: Math.max(0, Math.min(300, ex.rest_seconds | 0)), added: Date.now(),
  });
  save();
  return i < 0;
}
