// Wahoo Weather — what to wear today in Charlottesville (UVA).
// Scriptable script for a LARGE iPhone home-screen widget. Data: Open-Meteo (no key).
//
// SETUP
//   1. Install "Scriptable" (free) from the App Store.
//   2. Put this file in iCloud Drive › Scriptable (on a Mac: Finder › iCloud Drive › Scriptable).
//   3. Open Scriptable on the phone, tap WahooWeather to preview (and to try the simulator).
//   4. Home screen: long-press › + › Scriptable › Large › Add. Long-press the widget ›
//      Edit Widget › Script: WahooWeather.
//
// CUSTOM ART (all optional — anything missing falls back to emoji / gradient)
//   Make a folder iCloud Drive › Scriptable › WahooArt and drop PNGs in it:
//     background.png            whole widget background (about 1290×1350 px looks sharp)
//     sky-sunny.png  sky-cloudy.png  sky-fog.png  sky-rain.png  sky-snow.png  sky-storm.png
//     Clothing icons, named after the FIRST item on a line, lowercase, dashes for spaces:
//       long-sleeve.png  tee.png  hoodie.png  quarter-zip.png  flannel.png  puffer.png
//       windbreaker.png  hat.png  umbrella.png
//   Transparent PNGs work best for icons. Colors and fonts are in THEME just below.

// ───────────── Your style ─────────────
const THEME = {
  font: null,              // e.g. "AvenirNext-Regular" or "Futura-Medium" (any font iOS ships); null = system
  fontBold: null,          // e.g. "AvenirNext-Bold"; null = system bold
  text: "#FFFFFF",
  dim: "#FFFFFFAA",        // secondary text (8-digit hex = with alpha)
  accent: "#F84C1E",       // UVA orange — layer labels
  later: "#9FC5FF",        // "Later" heading
  sim: "#E5484D",          // SIMULATED tag
  gradient: ["#232D4B", "#141824"], // background when there's no background.png (UVA navy)
  skyIconSize: 54,
  itemIconSize: 18,
};

// ───────────── Data ─────────────
const URL =
  "https://api.open-meteo.com/v1/forecast?latitude=38.0293&longitude=-78.4767" +
  "&current=temperature_2m,apparent_temperature,weather_code" +
  "&daily=temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min," +
  "precipitation_probability_max,uv_index_max,wind_speed_10m_max,weather_code" +
  "&hourly=apparent_temperature,precipitation_probability,wind_speed_10m" +
  "&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=America%2FNew_York&forecast_days=1";

// ───────────── Outfit logic (same as the desktop widget) ─────────────
const icon = (c) =>
  c === 0 ? "☀️" : c <= 2 ? "🌤️" : c === 3 ? "☁️" : c <= 48 ? "🌫️" :
  c <= 57 ? "🌦️" : c <= 67 ? "🌧️" : c <= 77 ? "❄️" : c <= 82 ? "🌧️" :
  c <= 86 ? "🌨️" : "⛈️";

const skyArt = (c) =>
  c <= 1 ? "sky-sunny" : c <= 3 ? "sky-cloudy" : c <= 48 ? "sky-fog" :
  (c >= 71 && c <= 77) || c === 85 || c === 86 ? "sky-snow" : c >= 95 ? "sky-storm" : "sky-rain";

// Layer model — each item belongs to exactly ONE slot; mid layers are never stacked.
const tierRaw = (f) => {
  if (f < 32) return { level: 0, t: "🥶 Bundle up", base: "Long sleeve", mid: "Hoodie or crewneck", outer: "Puffer", extras: "Hat & gloves" };
  if (f < 45) return { level: 1, t: "🧥 Layer up", base: "Tee or long sleeve", mid: "Hoodie, crewneck, or quarter zip", outer: "Puffer or light jacket" };
  if (f < 55) return { level: 2, t: "🧶 Layer up", base: "Tee or long sleeve", mid: "Hoodie, crewneck, or quarter zip", outer: "Windbreaker (optional)" };
  if (f < 65) return { level: 3, t: "🍂 One light layer", base: "Tee", mid: "Quarter zip, flannel, or jean jacket" };
  if (f < 75) return { level: 4, t: "👕 T-shirt weather", base: "Tee", mid: "Flannel (optional)" };
  if (f < 80) return { level: 5, t: "👕 T-shirt weather", base: "Tee" };
  return { level: 6, t: "🩳 Stay cool", base: "Tee & shorts" };
};
const tier = (f) => {
  const o = tierRaw(f);
  if (o.mid || o.outer) o.base = "Tee or long sleeve";
  return o;
};

const SLOTS = [["base", "Base"], ["mid", "Mid"], ["outer", "Outer"], ["extras", "Extras"]];
const WINDOWS = [
  { name: "Morning", from: 7, to: 10, next: "afternoon" },
  { name: "Afternoon", from: 11, to: 18, next: "evening" },
  { name: "Evening", from: 19, to: 23, next: null },
];
const SIGNIFICANT = 10; // °F change before suggesting shedding/adding

const stats = (h, w) => {
  const idx = h.time.map((_, i) => i).filter((i) => {
    const hr = parseInt(h.time[i].slice(11, 13), 10);
    return hr >= w.from && hr <= w.to;
  });
  const temps = idx.map((i) => h.apparent_temperature[i]);
  const avg = temps.reduce((a, b) => a + b, 0) / temps.length;
  return {
    ...w,
    avg,
    rain: Math.max(...idx.map((i) => h.precipitation_probability[i])),
    wind: Math.max(...idx.map((i) => h.wind_speed_10m[i])),
    outfit: tier(avg),
  };
};

const diff = (a, b) => {
  const real = (v) => (v && !v.includes("(optional)") ? v : null);
  const lines = [];
  for (const [k] of SLOTS.slice(1)) {
    const x = real(a[k]);
    const y = real(b[k]);
    if (x && !y) lines.push(["Take off", x]);
    else if (!x && y) lines.push(["Add", y]);
    else if (x && y && x !== y) {
      const items = (v) => v.replace(/,? or /, ", ").split(", ").map((s) => s.toLowerCase());
      const list = (arr) => (arr.length < 3 ? arr.join(" or ") : `${arr.slice(0, -1).join(", ")}, or ${arr[arr.length - 1]}`);
      const ys = items(y);
      const from = items(x).filter((i) => !ys.includes(i));
      if (from.length) lines.push(["Swap", `${list(from)} → ${list(ys)}`]);
    }
  }
  const ORDER = { "Take off": 0, Swap: 1, Add: 2 };
  return lines.sort((p, q) => ORDER[p[0]] - ORDER[q[0]]);
};

const advise = (data, hour = new Date().getHours()) => {
  const h = data.hourly;
  const wi = hour < 11 ? 0 : hour < 19 ? 1 : 2;
  const now = stats(h, WINDOWS[wi]);
  const nextW = WINDOWS[wi + 1] ? stats(h, WINDOWS[wi + 1]) : null;

  let later = null;
  if (nextW && Math.abs(nextW.avg - now.avg) >= SIGNIFICANT && nextW.outfit.level !== now.outfit.level) {
    const warmer = nextW.avg > now.avg;
    later = {
      head: `${warmer ? "☀️ Warmer" : "🌙 Cooler"} by ${now.next} (~${Math.round(nextW.avg)}°)`,
      lines: diff(now.outfit, nextW.outfit),
    };
  }

  const tips = [];
  const scope = nextW ? [now, nextW] : [now];
  const wettest = scope.reduce((a, b) => (b.rain > a.rain ? b : a));
  const code = data.current.weather_code;
  const rainingNow = (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95;
  if (rainingNow) tips.push("☔ It's raining. Bring an umbrella");
  else if (wettest.rain >= 30) tips.push(`☔ Bring an umbrella (${wettest.rain}% rain, ${wettest.name.toLowerCase()})`);
  if (wettest.rain >= 60) tips.push("🌧️ Rain jacket if you have one");
  const windy = scope.find((p) => p.wind > 20);
  if (windy) tips.push(`💨 Windy ${windy.name.toLowerCase()} (gusts ${Math.round(windy.wind)} mph) — windbreaker`);
  if (wi < 2 && Math.round(data.daily.uv_index_max[0]) >= 3) tips.push("🕶️ Sunglasses & sunscreen");
  return { now, later, tips };
};

// ───────────── Simulator (tap the script inside Scriptable) ─────────────
const SIM_HOURS = { Morning: 8, Afternoon: 14, Evening: 20 };
const PRESETS = {
  "Rainy morning": { time: "Morning", morning: 50, afternoon: 55, evening: 50, rain: 80, wind: 10, uv: 1, sky: 63 },
  "Cold snap": { time: "Morning", morning: 15, afternoon: 25, evening: 18, rain: 0, wind: 12, uv: 2, sky: 3 },
  "Snow day": { time: "Morning", morning: 24, afternoon: 30, evening: 22, rain: 90, wind: 15, uv: 1, sky: 73 },
  "Big warm-up": { time: "Morning", morning: 38, afternoon: 68, evening: 55, rain: 0, wind: 5, uv: 5, sky: 0 },
  "Cold evening": { time: "Afternoon", morning: 45, afternoon: 62, evening: 40, rain: 10, wind: 8, uv: 4, sky: 2 },
  "Windy": { time: "Morning", morning: 50, afternoon: 55, evening: 48, rain: 10, wind: 30, uv: 3, sky: 3 },
  "Hot & sunny": { time: "Afternoon", morning: 75, afternoon: 90, evening: 80, rain: 0, wind: 5, uv: 9, sky: 0 },
};

const buildSim = (s) => {
  const time = [], at = [], pr = [], ws = [];
  for (let i = 0; i < 24; i++) {
    time.push(`2026-01-01T${String(i).padStart(2, "0")}:00`);
    at.push(i < 11 ? s.morning : i < 19 ? s.afternoon : s.evening);
    pr.push(s.rain);
    ws.push(s.wind);
  }
  const cur = s[s.time.toLowerCase()];
  const all = [s.morning, s.afternoon, s.evening];
  return {
    current: { temperature_2m: cur, apparent_temperature: cur, weather_code: s.sky },
    daily: { temperature_2m_max: [Math.max(...all)], temperature_2m_min: [Math.min(...all)], uv_index_max: [s.uv] },
    hourly: { time, apparent_temperature: at, precipitation_probability: pr, wind_speed_10m: ws },
  };
};

const pick = async (title, options) => {
  const a = new Alert();
  a.title = title;
  options.forEach((o) => a.addAction(o));
  a.addCancelAction("Cancel");
  const i = await a.presentSheet();
  return i < 0 ? null : options[i];
};

// ───────────── Files: cache + art ─────────────
const fm = FileManager.iCloud();
const root = fm.documentsDirectory();
const CACHE = fm.joinPath(root, "WahooWeather-cache.json");
const ART = fm.joinPath(root, "WahooArt");

const art = async (name) => {
  const p = fm.joinPath(ART, `${name}.png`);
  if (!fm.fileExists(p)) return null;
  if (!fm.isFileDownloaded(p)) await fm.downloadFileFromiCloud(p);
  return fm.readImage(p);
};
// "Hoodie, crewneck, or quarter zip" → "hoodie"; "Tee or long sleeve" → "tee"
const artName = (text) => text.split(/,| or | & /)[0].replace(/\(.*\)/, "").trim().toLowerCase().replace(/\s+/g, "-");

const loadLive = async () => {
  try {
    const req = new Request(URL);
    req.timeoutInterval = 15;
    const data = await req.loadJSON();
    if (!data.hourly) throw new Error("bad response");
    fm.writeString(CACHE, JSON.stringify({ at: Date.now(), data }));
    return { data, at: new Date() };
  } catch (e) {
    if (!fm.fileExists(CACHE)) return null;
    if (!fm.isFileDownloaded(CACHE)) await fm.downloadFileFromiCloud(CACHE);
    const c = JSON.parse(fm.readString(CACHE));
    return { data: c.data, at: new Date(c.at), stale: true };
  }
};

// ───────────── Drawing ─────────────
const font = (size, bold = false) =>
  bold
    ? THEME.fontBold ? new Font(THEME.fontBold, size) : Font.boldSystemFont(size)
    : THEME.font ? new Font(THEME.font, size) : Font.systemFont(size);

const txt = (stack, s, size, { bold = false, color = THEME.text, lines = 1 } = {}) => {
  const t = stack.addText(s);
  t.font = font(size, bold);
  t.textColor = new Color(color);
  t.lineLimit = lines;
  t.minimumScaleFactor = 0.75;
  return t;
};

const row = async (w, iconName, build) => {
  const r = w.addStack();
  r.layoutHorizontally();
  r.centerAlignContent();
  r.spacing = 6;
  const img = iconName ? await art(iconName) : null;
  if (img) {
    const i = r.addImage(img);
    i.imageSize = new Size(THEME.itemIconSize, THEME.itemIconSize);
  }
  build(r);
  r.addSpacer();
  return r;
};

const draw = async (data, hour, footer, simLabel) => {
  const w = new ListWidget();
  w.setPadding(16, 18, 14, 18);
  w.spacing = 3;
  w.url = "https://open-meteo.com";

  const bg = await art("background");
  if (bg) w.backgroundImage = bg;
  else {
    const g = new LinearGradient();
    g.colors = THEME.gradient.map((c) => new Color(c));
    g.locations = [0, 1];
    w.backgroundGradient = g;
  }

  if (!data) {
    txt(w, "WAHOO WEATHER", 11, { bold: true, color: THEME.dim });
    w.addSpacer(8);
    txt(w, "Couldn't load the weather. Check your connection.", 15, { lines: 3 });
    w.addSpacer();
    return w;
  }

  const c = data.current, d = data.daily;
  const { now, later, tips } = advise(data, hour);
  const o = now.outfit;

  // Header: city + temp | sky art
  const top = w.addStack();
  top.layoutHorizontally();
  top.centerAlignContent();
  const left = top.addStack();
  left.layoutVertically();
  const cityRow = left.addStack();
  cityRow.spacing = 6;
  txt(cityRow, "CHARLOTTESVILLE · UVA", 11, { bold: true, color: THEME.dim });
  if (simLabel) txt(cityRow, `SIMULATED · ${simLabel}`, 11, { bold: true, color: THEME.sim });
  txt(left, `${Math.round(c.temperature_2m)}°`, 46, { color: THEME.text });
  top.addSpacer();
  const sky = await art(skyArt(c.weather_code));
  if (sky) {
    const i = top.addImage(sky);
    i.imageSize = new Size(THEME.skyIconSize, THEME.skyIconSize);
  } else txt(top, icon(c.weather_code), 40);

  txt(w, `H ${Math.round(d.temperature_2m_max[0])}° · L ${Math.round(d.temperature_2m_min[0])}° · feels ${Math.round(c.apparent_temperature)}° · UV ${Math.round(d.uv_index_max[0])}`, 13, { color: THEME.dim });
  w.addSpacer(8);

  // What to wear
  txt(w, "WHAT TO WEAR", 11, { bold: true, color: THEME.dim });
  txt(w, o.t, 19, { bold: true });
  for (const [k, label] of SLOTS) {
    if (!o[k]) continue;
    const name = k === "mid" && !o.outer ? "Outer" : label;
    await row(w, artName(o[k]), (r) => {
      txt(r, name, 14, { bold: true, color: THEME.accent });
      txt(r, o[k], 14, { lines: 2 });
    });
  }

  // Later
  if (later) {
    w.addSpacer(6);
    txt(w, later.head, 13, { bold: true, color: THEME.later });
    for (const [verb, what] of later.lines) {
      await row(w, null, (r) => {
        txt(r, verb, 13, { bold: true, color: THEME.accent });
        txt(r, what, 13, { lines: 2 });
      });
    }
  }

  // Tips
  if (tips.length) {
    w.addSpacer(6);
    for (const t of tips) {
      await row(w, t.startsWith("☔") ? "umbrella" : null, (r) => txt(r, t, 13, { lines: 2 }));
    }
  }

  w.addSpacer();
  txt(w, footer, 10, { color: THEME.dim });
  return w;
};

// ───────────── Run ─────────────
const timeStr = (date) => {
  const df = new DateFormatter();
  df.useShortTimeStyle();
  return df.string(date);
};

let widget;
if (config.runsInWidget) {
  const live = await loadLive();
  widget = await draw(live && live.data, new Date().getHours(),
    live ? `${live.stale ? "Offline · last updated" : "Updated"} ${timeStr(live.at)}` : "", null);
  widget.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);
  Script.setWidget(widget);
} else {
  // Inside the app: choose live weather or a simulated scenario to preview
  const choice = await pick("Wahoo Weather", ["Live weather", ...Object.keys(PRESETS)]);
  if (choice === "Live weather") {
    const live = await loadLive();
    widget = await draw(live && live.data, new Date().getHours(), live ? `Updated ${timeStr(live.at)}` : "", null);
  } else if (choice) {
    const p = PRESETS[choice];
    const t = (await pick("Time of day", [`${p.time} (preset)`, "Morning", "Afternoon", "Evening"])) || `${p.time} (preset)`;
    const time = t.endsWith("(preset)") ? p.time : t;
    const s = { ...p, time };
    widget = await draw(buildSim(s), SIM_HOURS[time], `Simulated: ${choice}`, time);
  }
  if (widget) await widget.presentLarge();
}
Script.complete();
