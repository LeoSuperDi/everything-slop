// Claude calls, made straight from the browser with the user's own API key.
// The SDK is loaded on first use, so the rest of the app still works if the CDN is unreachable.
const SDK_URL = "https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@1.9.0/+esm";
const MODEL = "claude-opus-5-5";

let sdkPromise;
async function loadSDK() {
  sdkPromise ??= import(SDK_URL).then((m) => m.default).catch((e) => { sdkPromise = null; throw e; });
  try { return await sdkPromise; } catch { throw new UserError("Couldn't load the Claude library. Check your connection and try again."); }
}

export class UserError extends Error {}

async function askJSON(apiKey, { system, content, schema, effort = "medium" }) {
  if (!apiKey) throw new UserError("Add your Anthropic API key in Settings (gear icon) to use this.");
  const Anthropic = await loadSDK();
  // The key belongs to the user and stays on their device, so calling from the browser is intended here.
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  let res;
  try {
    res = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort, format: { type: "json_schema", schema } },
      system,
      messages: [{ role: "user", content }],
    });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) throw new UserError("That API key was rejected. Check it in Settings.");
    if (err instanceof Anthropic.RateLimitError) throw new UserError("Claude is busy right now. Try again in a minute.");
    if (err instanceof Anthropic.APIConnectionError) throw new UserError("Couldn't reach Claude. Check your internet connection.");
    if (err instanceof Anthropic.APIError) throw new UserError(`Claude error (${err.status ?? "network"}). Please try again.`);
    throw err;
  }
  if (res.stop_reason === "refusal") throw new UserError("Claude couldn't help with that request.");
  if (res.stop_reason === "max_tokens") throw new UserError("The answer was too long. Try a simpler request.");
  const text = res.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  try { return JSON.parse(text); } catch { throw new UserError("Claude returned an unreadable answer. Please try again."); }
}

const num = { type: "number" };

const FOOD_SCHEMA = {
  type: "object",
  properties: {
    meal_name: { type: "string" },
    confidence: { type: "string", enum: ["high", "medium", "low"] },
    notes: { type: "string" },
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          portion: { type: "string" },
          grams: num, calories: num, protein_g: num, carbs_g: num, fat_g: num,
        },
        required: ["name", "portion", "grams", "calories", "protein_g", "carbs_g", "fat_g"],
        additionalProperties: false,
      },
    },
  },
  required: ["meal_name", "confidence", "notes", "items"],
  additionalProperties: false,
};

const FOOD_SYSTEM = `You are a registered dietitian estimating nutrition from photos or descriptions.
Identify each distinct food or drink, estimate a realistic portion in grams using visual cues (plate size, utensils, hands),
and give calories, protein, carbs and fat for that portion based on standard nutrition databases (USDA-style values).
Include hidden calories you can reasonably infer (cooking oil, butter, dressings, sugar in drinks) and mention them in notes.
If the image contains no food, return an empty items array and explain in notes. Keep notes to one or two short sentences.`;

/** imageB64: base64 JPEG without data: prefix */
export function analyzeFoodPhoto(apiKey, imageB64, extra = "") {
  return askJSON(apiKey, {
    system: FOOD_SYSTEM,
    schema: FOOD_SCHEMA,
    content: [
      { type: "image", source: { type: "base64", media_type: "image/jpeg", data: imageB64 } },
      { type: "text", text: `Estimate the nutrition of this meal.${extra ? ` Details from the user: ${extra}` : ""}` },
    ],
  });
}

export function analyzeFoodText(apiKey, description) {
  return askJSON(apiKey, {
    system: FOOD_SYSTEM,
    schema: FOOD_SCHEMA,
    content: [{ type: "text", text: `Estimate the nutrition of: ${description}` }],
  });
}

const exercise = {
  type: "object",
  properties: {
    name: { type: "string" },
    sets: { type: "integer" },
    reps: { type: "string", description: "e.g. '12', '8-10 each side', or '' when timed" },
    work_seconds: { type: "integer", description: "seconds of work per set when timed, else 0" },
    rest_seconds: { type: "integer" },
    cue: { type: "string", description: "one short form cue" },
  },
  required: ["name", "sets", "reps", "work_seconds", "rest_seconds", "cue"],
  additionalProperties: false,
};

const WORKOUT_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    summary: { type: "string" },
    estimated_calories: { type: "integer" },
    target_zone: { type: "string" },
    warmup: { type: "array", items: exercise },
    main: { type: "array", items: exercise },
    cooldown: { type: "array", items: exercise },
  },
  required: ["title", "summary", "estimated_calories", "target_zone", "warmup", "main", "cooldown"],
  additionalProperties: false,
};

export function generateWorkout(apiKey, req) {
  const { goal, minutes, equipment, level, notes, profile, todayTotals, favorites = [] } = req;
  return askJSON(apiKey, {
    effort: "medium",
    system: `You are an encouraging, safety-minded certified personal trainer. Design one workout that fits the time exactly
(warm-up + main + cool-down, counting rest). Use only the listed equipment. Prefer well-known exercises with clear names.
Respect any injuries or limits mentioned by giving safe alternatives. Estimate calories burned for this person realistically.
Title: short and motivating (max 5 words). Summary: one sentence.`,
    schema: WORKOUT_SCHEMA,
    content: [{
      type: "text",
      text: [
        `Goal: ${goal}`, `Length: ${minutes} minutes`, `Equipment: ${equipment}`, `Level: ${level}`,
        `Person: ${profile.sex === "f" ? "female" : "male"}, ${profile.age} y, ${profile.weight} kg, ${profile.height} cm`,
        `Today so far: ate ${todayTotals.eaten} kcal and ${Math.round(todayTotals.protein)} g protein, burned ${todayTotals.burned} kcal; daily goal ${profile.kcalGoal} kcal.`,
        notes ? `Notes: ${notes}` : "",
        favorites.length ? `Favorite exercises (include the ones that fit the goal and equipment, keeping their names): ${favorites.join("; ")}` : "",
        profile.age < 18
          ? `This person is ${profile.age}, still growing. Keep it age-appropriate: bodyweight or light loads, good form, fun and sport performance. No max lifts or punishing volume, and never frame exercise as burning off food or losing weight.`
          : "",
      ].filter(Boolean).join("\n"),
    }],
  });
}
