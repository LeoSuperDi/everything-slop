// Pure food and workout math (no DOM), so it can be unit-tested in Node.
import { bmr } from "./watch.js?v=9";

/** Nutrition for `grams` of a product whose values are per 100 g. */
export function scaleFood(per100, grams) {
  const f = Math.max(0, +grams || 0) / 100;
  return { kcal: per100.kcal * f, protein: per100.protein * f, carbs: per100.carbs * f, fat: per100.fat * f };
}

/** Sum Claude's estimated items, scaled by a portion multiplier (1 = as estimated). */
export function sumItems(items, multiplier = 1) {
  const v = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  for (const it of items) {
    v.kcal += it.calories; v.protein += it.protein_g; v.carbs += it.carbs_g; v.fat += it.fat_g;
  }
  for (const k in v) v[k] *= multiplier;
  return v;
}

export const isMinor = (age) => +age < 18;

// Moderately active estimated calorie needs by age and sex, Dietary Guidelines for Americans 2020-2025 (Appendix 2).
const TEEN_KCAL = {
  f: { 9: 1600, 10: 1800, 11: 1800, 12: 2000, 13: 2000, 14: 2000, 15: 2000, 16: 2000, 17: 2000 },
  m: { 9: 1800, 10: 1800, 11: 2000, 12: 2200, 13: 2200, 14: 2400, 15: 2600, 16: 2800, 17: 2800 },
};

/**
 * Adults: maintenance calories (light activity) and protein at 1.6 g/kg.
 * Under 18: the guideline table for their age (never a deficit, since they're still growing) and 1.2 g/kg protein.
 */
export function suggestGoals(p) {
  if (isMinor(p.age)) {
    const age = Math.max(9, Math.min(17, Math.round(p.age)));
    return { kcalGoal: TEEN_KCAL[p.sex === "f" ? "f" : "m"][age], proteinGoal: Math.round(p.weight * 1.2) };
  }
  return { kcalGoal: Math.round((bmr(p) * 1.4) / 10) * 10, proteinGoal: Math.round(p.weight * 1.6) };
}

/* ---------- body weight ---------- */
export const KG_PER_LB = 0.45359237;
export const toUnit = (kg, unit) => (unit === "lb" ? kg / KG_PER_LB : kg);
export const fromUnit = (v, unit) => (unit === "lb" ? v * KG_PER_LB : v);

/** Height: stored in cm, shown as ft/in alongside lb. */
export function cmToFtIn(cm) {
  const total = Math.round(cm / 2.54);
  return { ft: Math.floor(total / 12), inch: total % 12 };
}
export const ftInToCm = (ft, inch) => Math.round((+ft * 12 + +inch) * 2.54 * 10) / 10;
export function fmtHeight(cm, unit) {
  if (unit !== "lb") return `${Math.round(cm)} cm`;
  const { ft, inch } = cmToFtIn(cm);
  return `${ft} ft ${inch} in`;
}

/** BMI = kg / m². Same sum at every age; under 18 it's read on age-and-sex growth charts, not adult ranges. */
export function bmi(kg, cm) {
  if (!kg || !cm) return null;
  return kg / (cm / 100) ** 2;
}

/** Weigh-ins ({date:'YYYY-MM-DD', kg}) within the last `days` days of `today` (all when days is 0). */
export function weightsInRange(weights, days, today) {
  if (!days) return weights;
  const cutoff = new Date(today + "T00:00:00");
  cutoff.setDate(cutoff.getDate() - days);
  return weights.filter((w) => new Date(w.date + "T00:00:00") >= cutoff);
}

/** Change from the first to the last weigh-in of a list, in kg (null with fewer than two). */
export function weightChange(list) {
  return list.length < 2 ? null : list.at(-1).kg - list[0].kg;
}

/** Days in a row, ending today or yesterday, that have at least one food entry. */
export function logStreak(days, today) {
  const d = new Date(today + "T00:00:00");
  const key = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  const has = (k) => days[k]?.entries?.some((e) => e.type === "food");
  if (!has(key(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (has(key(d))) { n += 1; d.setDate(d.getDate() - 1); }
  return n;
}

/** Flatten a generated workout into player steps: one per set, with rests between (none after a phase's last set). */
export function buildSteps(w) {
  const steps = [];
  for (const [phase, list] of [["Warm-up", w.warmup], ["Workout", w.main], ["Cool-down", w.cooldown]]) {
    list.forEach((x, xi) => {
      const sets = Math.max(1, Math.min(10, x.sets | 0));
      for (let s = 1; s <= sets; s++) {
        steps.push({ kind: "work", phase, x, set: s, sets, seconds: Math.max(0, x.work_seconds | 0) });
        const last = s === sets && xi === list.length - 1;
        if (x.rest_seconds > 0 && !last) steps.push({ kind: "rest", phase, x, seconds: x.rest_seconds | 0 });
      }
    });
  }
  return steps;
}

/** Rough minutes for a list of exercises: each set is its timed length or ~40 s of reps, plus rests. */
export function exerciseMinutes(list) {
  let sec = 0;
  for (const x of list) {
    const sets = Math.max(1, Math.min(10, x.sets | 0));
    sec += sets * ((x.work_seconds | 0) || 40) + Math.max(0, sets - 1) * (x.rest_seconds | 0);
  }
  return Math.max(1, Math.round(sec / 60));
}

/** A workout made only from starred exercises, run by the same player, with no Claude call. */
export function favoritesWorkout(favs) {
  const main = favs.map((f) => ({ name: f.name, sets: f.sets || 3, reps: f.reps || "", work_seconds: f.work_seconds || 0, rest_seconds: f.rest_seconds ?? 30, cue: f.cue || "" }));
  const minutes = exerciseMinutes(main);
  return {
    title: "My favorites", summary: `${main.length} starred exercise${main.length === 1 ? "" : "s"}, back to back.`,
    estimated_calories: Math.round(minutes * 7), // ~7 kcal/min, a typical moderate circuit
    target_zone: "Your pace", minutes, warmup: [], main, cooldown: [],
  };
}

/** Without a watch: Claude's calorie estimate pro-rated by time spent (capped at 1.5x the plan). */
export function estimateWorkoutKcal(estimated, plannedMin, elapsedMin) {
  if (!plannedMin) return 0;
  return (estimated * Math.min(Math.max(0, elapsedMin), plannedMin * 1.5)) / plannedMin;
}

/* ---------- equipment ---------- */
export const BASE_EQUIPMENT = ["None", "Dumbbells", "Bands", "Kettlebell", "Pull-up bar", "Bench", "Machines", "Full gym"];
export const MACHINES = ["Leg press", "Cable machine", "Lat pulldown", "Chest press", "Seated row", "Shoulder press",
  "Leg extension", "Leg curl", "Smith machine", "Treadmill", "Stationary bike", "Rowing machine", "Elliptical", "Stair climber"];

/** Tap a chip: "None" clears the rest, anything else clears "None", and an empty pick falls back to "None". */
export function toggleEquipment(selected, item) {
  let next = selected.includes(item) ? selected.filter((x) => x !== item) : [...selected, item];
  if (item === "None" && next.includes("None")) next = ["None"];
  else next = next.filter((x) => x !== "None");
  return next.length ? next : ["None"];
}

/** What the coach is told, e.g. "Dumbbells, Bands, Machines (leg press, cable machine)". */
export function describeEquipment(selected, machines = []) {
  if (!selected.length || (selected.length === 1 && selected[0] === "None")) return "None (bodyweight only)";
  return selected.map((x) => x === "Machines"
    ? (machines.length ? `Machines (${machines.map((m) => m.toLowerCase()).join(", ")})` : "Machines (any common gym machines)")
    : x).join(", ");
}
