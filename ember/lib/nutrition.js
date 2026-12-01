// Pure food and workout math (no DOM), so it can be unit-tested in Node.
import { bmr } from "./watch.js";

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

/** Maintenance calories (light activity) and protein at 1.6 g/kg. */
export function suggestGoals(p) {
  return { kcalGoal: Math.round((bmr(p) * 1.4) / 10) * 10, proteinGoal: Math.round(p.weight * 1.6) };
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

/** Without a watch: Claude's calorie estimate pro-rated by time spent (capped at 1.5x the plan). */
export function estimateWorkoutKcal(estimated, plannedMin, elapsedMin) {
  if (!plannedMin) return 0;
  return (estimated * Math.min(Math.max(0, elapsedMin), plannedMin * 1.5)) / plannedMin;
}
