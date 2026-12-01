// Bluetooth heart-rate connection (standard GATT Heart Rate profile 0x180D)
// plus calorie estimation from heart rate.

export const bleSupported = () => typeof navigator !== "undefined" && !!navigator.bluetooth;

/** Mifflin-St Jeor resting energy, kcal/day */
export function bmr({ weight, height, age, sex }) {
  return 10 * weight + 6.25 * height - 5 * age + (sex === "f" ? -161 : 5);
}

/**
 * Active kcal per minute from heart rate (Keytel et al. 2005), minus resting burn,
 * so it measures calories *above* what you'd burn sitting still.
 * The formula is only meaningful during exercise, so low heart rates count as 0.
 */
export function activeKcalPerMin(hr, p) {
  if (!hr || hr < 90) return 0;
  const gross = p.sex === "f"
    ? (-20.4022 + 0.4472 * hr - 0.1263 * p.weight + 0.074 * p.age) / 4.184
    : (-55.0969 + 0.6309 * hr + 0.1988 * p.weight + 0.2017 * p.age) / 4.184;
  return Math.max(0, gross - bmr(p) / 1440);
}

export function hrZone(hr, age) {
  const max = 208 - 0.7 * age; // Tanaka
  const pct = hr / max;
  if (pct < 0.5) return { n: 0, name: "Rest" };
  if (pct < 0.6) return { n: 1, name: "Warm-up" };
  if (pct < 0.7) return { n: 2, name: "Fat burn" };
  if (pct < 0.8) return { n: 3, name: "Cardio" };
  if (pct < 0.9) return { n: 4, name: "Hard" };
  return { n: 5, name: "Max" };
}

/** Parse a Heart Rate Measurement characteristic value (spec 0x2A37). */
export function parseHeartRate(view) {
  const flags = view.getUint8(0);
  return flags & 0x01 ? view.getUint16(1, true) : view.getUint8(1);
}

/**
 * Emits: "hr" {bpm}, "status" {text, connected}, "battery" {level}
 */
export class Watch extends EventTarget {
  device = null;
  demoTimer = null;
  bpm = 0;
  connected = false;
  name = "";

  #emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  #status(text, connected = this.connected) { this.connected = connected; this.#emit("status", { text, connected }); }
  #hr(bpm) { this.bpm = bpm; this.#emit("hr", { bpm }); }

  async connect() {
    if (!bleSupported()) {
      throw new Error("This browser can't use Bluetooth. Use Chrome on Android/desktop, or the Bluefy browser on iPhone.");
    }
    this.stopDemo();
    this.#status("Choose your watch…", false);
    const device = await navigator.bluetooth.requestDevice({
      filters: [{ services: ["heart_rate"] }],
      optionalServices: ["battery_service"],
    });
    if (this.device !== device) device.addEventListener("gattserverdisconnected", this.#onDrop);
    this.device = device;
    this.name = device.name || "Watch";
    await this.#attach();
  }

  async #attach() {
    this.#status(`Connecting to ${this.name}…`, false);
    const server = await this.device.gatt.connect();
    const svc = await server.getPrimaryService("heart_rate");
    const ch = await svc.getCharacteristic("heart_rate_measurement");
    ch.addEventListener("characteristicvaluechanged", (e) => this.#hr(parseHeartRate(e.target.value)));
    await ch.startNotifications();
    this.#status(`Connected to ${this.name}`, true);
    this.#readBattery(server);
  }

  async #readBattery(server) {
    try {
      const svc = await server.getPrimaryService("battery_service");
      const ch = await svc.getCharacteristic("battery_level");
      const v = await ch.readValue();
      this.battery = v.getUint8(0);
      this.#emit("battery", { level: this.battery });
    } catch { /* battery service is optional */ }
  }

  #onDrop = () => this.#reconnect();

  async #reconnect() {
    if (!this.device) return;
    this.#hr(0);
    for (let attempt = 1; attempt <= 3 && this.device; attempt++) {
      this.#status(`Connection lost, retrying (${attempt}/3)…`, false);
      try { await this.#attach(); return; } catch { await new Promise((r) => setTimeout(r, 1500 * attempt)); }
    }
    this.#status("Disconnected", false);
  }

  disconnect() {
    this.stopDemo();
    const d = this.device;
    this.device = null; // prevents auto-reconnect
    d?.removeEventListener?.("gattserverdisconnected", this.#onDrop);
    if (d?.gatt?.connected) d.gatt.disconnect();
    this.#hr(0);
    this.#status("Not connected", false);
  }

  /** Simulated heart rate so the app can be tried without a watch. */
  startDemo() {
    this.disconnect();
    this.name = "Demo";
    let t = 0;
    this.demoTimer = setInterval(() => {
      t += 1;
      const base = 118 + 28 * Math.sin(t / 25);
      this.#hr(Math.round(base + (Math.random() * 6 - 3)));
    }, 1000);
    this.#status("Demo mode: simulated heart rate", true); // after the timer, so listeners see isDemo
  }

  stopDemo() {
    if (this.demoTimer) { clearInterval(this.demoTimer); this.demoTimer = null; }
  }

  get isDemo() { return !!this.demoTimer; }
  /** Connected to a real device (demo heart rate never counts toward real calories). */
  get isReal() { return this.connected && !this.demoTimer; }
}
