// Camera barcode scanning + Open Food Facts lookup.

const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e"];

/**
 * Starts scanning into a <video>. Resolves with the barcode string, or null if stopped.
 * Uses the native BarcodeDetector where available (Chrome/Android), ZXing otherwise (iOS Safari, Firefox).
 */
export function scanBarcode(video, signal) {
  return ("BarcodeDetector" in window) ? scanNative(video, signal) : scanZxing(video, signal);
}

async function openCamera(video) {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
    audio: false,
  });
  video.srcObject = stream;
  await video.play();
  return () => { stream.getTracks().forEach((t) => t.stop()); video.srcObject = null; };
}

async function scanNative(video, signal) {
  const supported = await window.BarcodeDetector.getSupportedFormats?.() ?? FORMATS;
  const detector = new window.BarcodeDetector({ formats: FORMATS.filter((f) => supported.includes(f)) });
  const stop = await openCamera(video);
  try {
    while (!signal.aborted) {
      const codes = await detector.detect(video).catch(() => []);
      if (codes.length) return codes[0].rawValue;
      await new Promise((r) => setTimeout(r, 180));
    }
    return null;
  } finally { stop(); }
}

async function scanZxing(video, signal) {
  const { BrowserMultiFormatReader } = await import("https://cdn.jsdelivr.net/npm/@zxing/browser@0.2.1/+esm");
  if (signal.aborted) return null;
  const reader = new BrowserMultiFormatReader();
  return new Promise((resolve, reject) => {
    let controls;
    const done = (v) => { controls?.stop(); resolve(v); };
    signal.addEventListener("abort", () => done(null), { once: true });
    reader.decodeFromConstraints({ video: { facingMode: { ideal: "environment" } } }, video, (result) => {
      if (result) done(result.getText());
    }).then((c) => { controls = c; if (signal.aborted) c.stop(); }).catch(reject);
  });
}

/** Returns normalized product or null if not found. Values per 100 g plus serving info. */
export async function lookupBarcode(code) {
  const fields = "product_name,brands,nutriments,serving_size,serving_quantity,image_front_small_url";
  const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${fields}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Food database error (${res.status})`);
  const data = await res.json();
  if (data.status !== 1 || !data.product) return null;
  const p = data.product, n = p.nutriments || {};
  const kcal100 = n["energy-kcal_100g"] ?? (n["energy_100g"] != null ? n["energy_100g"] / 4.184 : null);
  return {
    code,
    name: p.product_name || "Unknown product",
    brand: (p.brands || "").split(",")[0].trim(),
    image: p.image_front_small_url || "",
    servingLabel: p.serving_size || "",
    servingGrams: Number(p.serving_quantity) || null,
    per100: {
      kcal: kcal100 ?? 0,
      protein: n.proteins_100g ?? 0,
      carbs: n.carbohydrates_100g ?? 0,
      fat: n.fat_100g ?? 0,
    },
    hasNutrition: kcal100 != null,
  };
}
