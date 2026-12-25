// Wahoo Weather — what to wear today, wherever you are (Charlottesville if your location is off).
// Scriptable script for a SMALL, MEDIUM or LARGE iPhone home-screen widget. Data: Open-Meteo (no key).
//
// SETUP
//   1. Install "Scriptable" (free) from the App Store.
//   2. Put this file in iCloud Drive › Scriptable (on a Mac: Finder › iCloud Drive › Scriptable).
//      No iCloud? Tap + in Scriptable, paste all of this in, and name it WahooWeather.
//   3. Open Scriptable on the phone, tap WahooWeather to preview (and to try the simulator).
//   4. Home screen: long-press › + › Scriptable › any size › Add. Long-press the widget ›
//      Edit Widget › Script: WahooWeather.
//
// LOCATION
//   Uses your current location, rounded to about half a mile, to ask Open-Meteo for the forecast.
//   Run the script once in the app and allow location. If it's off, the widget uses the last place
//   it knew, then Charlottesville. To always use Charlottesville, set USE_MY_LOCATION to false.
//
// CUSTOM ART (all optional — anything missing uses the built-in drawings)
//   Needs iCloud. Make a folder iCloud Drive › Scriptable › WahooArt and drop square, transparent PNGs in it:
//     Sky:    sun.png  partly.png  cloud.png  fog.png  rain.png  snow.png  storm.png
//     Line:   tee.png  longsleeve.png  hoodie.png  quarterzip.png  flannel.png  puffer.png
//             windbreaker.png  shorts.png  hat.png  sunscreen.png

// ───────────── Your style ─────────────
const CREAM = "#FEFAEF";
const BROWN = "#4B2E1E";
const SOFT = "#7A5A45"; // quieter text
const GOLD = "#E3B262"; // pegs, sunrise and moon

// ───────────── Data ─────────────
const USE_MY_LOCATION = true;
const CHARLOTTESVILLE = { latitude: 38.0293, longitude: -78.4767 };

const forecastURL = ({ latitude, longitude }) =>
  `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
  "&current=temperature_2m,apparent_temperature,weather_code" +
  "&daily=temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min," +
  "precipitation_probability_max,uv_index_max,wind_speed_10m_max,weather_code" +
  "&hourly=apparent_temperature,precipitation_probability,wind_speed_10m" +
  "&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto&forecast_days=1";

// ───────────── Outfit logic (same as the desktop widget) ─────────────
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

// ───────────── The card (same as the desktop widget) ─────────────
const plain = (s) => s.replace(/^[^A-Za-z]+/, "");


const sky = (c) =>
  c === 0 ? "sun" : c <= 2 ? "partly" : c === 3 ? "cloud" : c <= 48 ? "fog" :
  c <= 67 ? "rain" : c <= 77 ? "snow" : c <= 82 ? "rain" : c <= 86 ? "snow" : "storm";

// Drawings for one slot, named after the first item on its line
const clothes = (v) =>
  v === "Tee & shorts" ? ["tee", "shorts"] :
  [{ tee: "tee", long: "longsleeve", hoodie: "hoodie", quarter: "quarterzip", flannel: "flannel",
     puffer: "puffer", windbreaker: "windbreaker", hat: "hat" }[v.split(/[ ,]/)[0].toLowerCase()]].filter(Boolean);

const LABELS = { tee: "Tee", longsleeve: "Long sleeve", hoodie: "Hoodie", quarterzip: "Quarter zip", flannel: "Flannel",
  puffer: "Puffer", windbreaker: "Windbreaker", shorts: "Shorts", hat: "Hat", sunscreen: "Sunscreen" };
// Where the peg grabs each drawing: its top edge on the 100×100 grid
const TOP = { tee: 21, longsleeve: 21, hoodie: 5, quarterzip: 8, flannel: 26, puffer: 10, windbreaker: 10, shorts: 18, hat: 10, sunscreen: 8 };

// ...and where it ends, so its label can sit right underneath
const BOTTOM = { tee: 90, longsleeve: 90, hoodie: 90, quarterzip: 90, flannel: 90, puffer: 90, windbreaker: 90, shorts: 78, hat: 82, sunscreen: 92 };

const first = (v) => v.split(/, | or | & /)[0].toLowerCase();
const and = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} & ${a[a.length - 1]}`);

// "By afternoon: take off hoodie & puffer", or null when nothing you're shown needs to change
const changes = (now, later) => {
  const wearing = first(now.outfit.mid || "");
  const verbs = { "take off": [], "swap to": [], add: [] };
  later.lines.forEach(([verb, what]) => {
    if (verb !== "Swap") verbs[verb.toLowerCase()].push(first(what));
    else {
      const to = what.split(" → ")[1];
      if (!to.split(/, or | or |, /).includes(wearing)) verbs["swap to"].push(first(to));
    }
  });
  const parts = Object.keys(verbs).filter((v) => verbs[v].length).map((v) => `${v} ${and(verbs[v])}`);
  return parts.length ? `By ${now.next}: ${parts.join(", ")}` : null;
};

// Everything the card shows, worked out from the forecast
const summarize = (data, hour) => {
  const { now, later, tips } = advise(data, hour);
  const o = now.outfit;
  const w = WINDOWS.findIndex((x) => x.name === now.name);
  const next = WINDOWS[w + 1] && stats(data.hourly, WINDOWS[w + 1]);
  const has = (re) => tips.some((t) => re.test(t));
  const items = SLOTS.filter(([k]) => o[k]).flatMap(([k]) =>
    clothes(o[k]).map((name) => ({ name, optional: o[k].includes("(optional)") })));
  if (has(/sunscreen/)) items.push({ name: "sunscreen" }); // on the line, so no other note can hide it
  const change = later && changes(now, later);
  return {
    title: plain(o.t),
    temp: Math.round(data.current.temperature_2m),
    sky: sky(data.current.weather_code),
    uv: Math.round(data.daily.uv_index_max[0]),
    items,
    note: has(/umbrella/) ? "Bring an umbrella!" : has(/Windy/) ? "Windy out!" :
      later ? `${next.avg > now.avg ? "Warms up to" : "Cools to"} ${Math.round(next.avg)}°!` :
      has(/sunscreen/) ? "Wear sunscreen!" : `Feels ${Math.round(data.current.apparent_temperature)}°`,
    foot: change || (next ? `Feels ${Math.round(next.avg)}° by ${now.next}` : ""),
    change: !!change,
    progress: Math.min(100, Math.max(4, ((hour - 7) / 17) * 100)), // 7am to midnight
  };
};

// Clothesline from x=178 to x=374, sagging 10px. Wider labels get more of the line.
const LINE = { x0: 178, x1: 374, y: 24, sag: 10, sizes: [80, 80, 64, 52, 46] };
const BIG_LINE = { x0: 22, x1: 366, y: 166, sag: 13, sizes: [104, 104, 98, 82, 70] };
// Small is tight, so each item gets room for its own name
const SMALL_LINE = { x0: 13, x1: 171, y: 76, sag: 7, sizes: [68, 64, 53, 42, 35],
  room: { tee: 0.85, longsleeve: 1.4, quarterzip: 1.3, windbreaker: 1.5, sunscreen: 0.6, hat: 0.85 } };
const hang = (items, { x0, x1, y, sag, sizes, room } = LINE) => {
  const n = items.length;
  const share = ({ name }) => room ? (n < 3 ? 1 : room[name] || 1) : n < 4 ? 1 : name === "sunscreen" ? 0.7 : name === "windbreaker" ? 1.45 :
    name === "tee" && items.some((i) => i.name === "windbreaker") ? 0.8 : 1;
  const step = (x1 - x0 - 8) / items.reduce((a, i) => a + share(i), 0);
  const full = sizes[n - 1];
  let used = 0;
  return items.map((it, i) => {
    const x = x0 + 4 + step * (used + share(it) / 2);
    used += share(it);
    const t = (x - x0) / (x1 - x0);
    const size = it.name === "sunscreen" ? full * 0.58 : full;
    const lineY = y + 4 * t * (1 - t) * sag;
    const grab = ((TOP[it.name] + 3) * size) / 106;
    return { ...it, x, y: lineY, size, tilt: [-4, 3, -2, 4, -3][i % 5], grab,
      labelY: lineY - 3 - grab + ((BOTTOM[it.name] + 3) * size) / 106 + 5, label: it.name === "sunscreen" && (n > 3 || room) ? "SPF" : LABELS[it.name] };
  });
};

// ───────────── Drawings: [filled shapes, pen lines, fill color] on a 100×100 grid ─────────────
const DRAWINGS = {
  tee: ["M30 14L8 28L16 46L26 41L26 90L74 90L74 41L84 46L92 28L70 14C64 24 36 24 30 14Z", "M26 41L26 35M74 41L74 35", "#D98B5F"],
  longsleeve: ["M32 14L16 24L6 78L19 81L27 48L27 90L73 90L73 48L81 81L94 78L84 24L68 14C62 23 38 23 32 14Z", "M8 70L21 73M92 70L79 73", "#D98B5F"],
  hoodie: ["M34 16C34 2 66 2 66 16L80 22L94 76L82 80L74 50L74 90L26 90L26 50L18 80L6 76L20 22Z", "M34 16C36 30 64 30 66 16M44 27L44 42M56 27L56 42M33 78L40 62L60 62L67 78", "#93A585"],
  quarterzip: ["M38 8L62 8L65 18L81 24L94 77L81 80L74 50L74 90L26 90L26 50L19 80L6 77L19 24L35 18Z", "M35 18C42 24 58 24 65 18M50 10L50 42M26 82L74 82", "#93A585"],
  flannel: ["M34 14L18 22L6 76L19 80L26 50L26 90L74 90L74 50L81 80L94 76L82 22L66 14L50 26Z", "M50 26L50 90M38 20L38 90M62 20L62 90M26 44L74 44M26 62L74 62M26 78L74 78", "#C4694F"],
  puffer: ["M36 10L64 10L66 17L82 23L94 74L80 79L75 56L75 90L25 90L25 56L20 79L6 74L18 23L34 17Z", "M50 12L50 90M26 34L74 34M25 48L75 48M25 62L75 62M25 76L75 76M14 42L22 45M10 58L20 61M86 42L78 45M90 58L80 61", "#E3B262"],
  windbreaker: ["M36 10L64 10L66 17L82 23L94 74L80 79L75 56L75 90L25 90L25 56L20 79L6 74L18 23L34 17Z", "M50 12L50 90M24 42L50 52L76 42M32 70L41 77M68 70L59 77", "#8FAEB5"],
  shorts: ["M24 18L76 18L86 78L55 78L50 44L45 78L14 78Z", "M23 28L77 28M50 28L50 44", "#C9AE92"],
  hat: ["M18 64C18 18 82 18 82 64ZM12 64L88 64L88 82L12 82ZM42 18A8 8 0 1 0 58 18A8 8 0 1 0 42 18Z", "M30 65L30 81M44 65L44 81M58 65L58 81M72 65L72 81", "#C4694F"],
  sunscreen: ["M38 8L62 8L62 24L70 32L70 92L30 92L30 32L38 24Z", "M38 24L62 24M30 46L70 46M30 78L70 78M50 54L50 57M50 67L50 70M42 62L45 62M55 62L58 62", "#F0C24B"],
  sun: ["M30 50A20 20 0 1 0 70 50A20 20 0 1 0 30 50Z", "M50 10L50 20M50 80L50 90M10 50L20 50M80 50L90 50M22 22L29 29M71 71L78 78M22 78L29 71M71 29L78 22", "#E3B262"],
  cloud: ["M26 72A17 17 0 0 1 28 38A23 23 0 0 1 72 36A18 18 0 0 1 76 72Z", "", "#EADBC6"],
  partly: ["M44 34A17 17 0 1 1 78 34A17 17 0 1 1 44 34ZM22 80A15 15 0 0 1 24 50A20 20 0 0 1 62 48A16 16 0 0 1 66 80Z", "M61 4L61 10M86 34L92 34M80 14L85 9", "#E3B262"],
  fog: ["M26 56A15 15 0 0 1 28 26A21 21 0 0 1 70 24A16 16 0 0 1 74 56Z", "M16 68L76 68M28 80L88 80M20 92L64 92", "#EADBC6"],
  rain: ["M26 60A15 15 0 0 1 28 30A21 21 0 0 1 70 28A16 16 0 0 1 74 60Z", "M34 70L29 84M52 70L47 84M70 70L65 84", "#A9C0C4"],
  snow: ["M26 60A15 15 0 0 1 28 30A21 21 0 0 1 70 28A16 16 0 0 1 74 60Z", "M32 71L32 81M27 76L37 76M50 79L50 89M45 84L55 84M68 71L68 81M63 76L73 76", "#EADBC6"],
  storm: ["M26 60A15 15 0 0 1 28 30A21 21 0 0 1 70 28A16 16 0 0 1 74 60Z", "M54 62L42 78L56 78L46 94", "#B9A99B"],
};

const wobblyRect = (w, h, inset, r, phase, amp) => {
  const [x0, y0, x1, y1] = [inset, inset, w - inset, h - inset];
  const pts = [];
  const line = (ax, ay, bx, by) => {
    const n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 18));
    for (let i = 0; i < n; i++) pts.push([ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n]);
  };
  const corner = (cx, cy, from) => {
    for (let i = 0; i < 6; i++) {
      const t = ((from + 15 * i) * Math.PI) / 180;
      pts.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]);
    }
  };
  line(x0 + r, y0, x1 - r, y0); corner(x1 - r, y0 + r, -90);
  line(x1, y0 + r, x1, y1 - r); corner(x1 - r, y1 - r, 0);
  line(x1 - r, y1, x0 + r, y1); corner(x0 + r, y1 - r, 90);
  line(x0, y1 - r, x0, y0 + r); corner(x0 + r, y0 + r, 180);
  const n = pts.length;
  const slow = Math.round(n / 14), fast = Math.round(n / 6); // whole waves, so the ends meet
  const q = pts.map(([x, y], i) => {
    const t = (2 * Math.PI * i) / n;
    return [
      x + amp * (Math.sin(slow * t + phase) + 0.5 * Math.sin(fast * t + 2 * phase)),
      y + amp * (Math.cos(slow * t + phase) + 0.5 * Math.sin(fast * t + phase)),
    ];
  });
  const mid = (i) => {
    const [a, b] = [q[i % n], q[(i + 1) % n]];
    return `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`;
  };
  let d = `M${mid(0)}`;
  for (let i = 1; i <= n; i++) d += `Q${q[i % n][0].toFixed(1)} ${q[i % n][1].toFixed(1)} ${mid(i)}`;
  return `${d}Z`;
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
// Scriptable throws "iCloud is not supported" when iCloud is off, so only use it if this script lives there
const inICloud = /Mobile Documents|iCloud/.test(module.filename || "");
const fm = inICloud ? FileManager.iCloud() : FileManager.local();
const root = fm.documentsDirectory();
const CACHE = fm.joinPath(root, "WahooWeather-cache.json");
const ART_FOLDER = fm.joinPath(root, "WahooArt");

const customArt = async (name) => {
  const p = fm.joinPath(ART_FOLDER, `${name}.png`);
  if (!fm.fileExists(p)) return null;
  if (!fm.isFileDownloaded(p)) await fm.downloadFileFromiCloud(p);
  return fm.readImage(p);
};

const PLACE = fm.joinPath(root, "WahooWeather-place.json");

// Where you are now, else the last place we knew, else Charlottesville
const findPlace = async () => {
  if (!USE_MY_LOCATION) return CHARLOTTESVILLE;
  let timer;
  try {
    Location.setAccuracyToKilometer();
    // In a widget, don't let a slow location fix hold up the weather. In the app, wait for the permission prompt.
    const tooSlow = new Promise((_, no) => { timer = Timer.schedule(config.runsInWidget ? 8000 : 30000, false, () => no(new Error("no location"))); });
    const here = await Promise.race([Location.current(), tooSlow]);
    const round = (n) => Math.round(n * 100) / 100;
    const place = { latitude: round(here.latitude), longitude: round(here.longitude) };
    if (!Number.isFinite(place.latitude) || !Number.isFinite(place.longitude)) throw new Error("no location");
    fm.writeString(PLACE, JSON.stringify(place));
    return place;
  } catch (e) {
    try {
      if (!fm.fileExists(PLACE)) return CHARLOTTESVILLE;
      if (!fm.isFileDownloaded(PLACE)) await fm.downloadFileFromiCloud(PLACE);
      return JSON.parse(fm.readString(PLACE));
    } catch (e2) {
      return CHARLOTTESVILLE;
    }
  } finally {
    if (timer) timer.invalidate();
  }
};

const loadLive = async () => {
  try {
    const req = new Request(forecastURL(await findPlace()));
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

// ───────────── Pen: Scriptable has no SVG, so turn each path into short straight strokes ─────────────
// Handles the absolute commands the drawings use (M L C Q A Z). Returns [{ pts, closed }].
const flatten = (path) => {
  const out = [];
  let cur = null, x = 0, y = 0;
  const to = (nx, ny) => { cur.pts.push([nx, ny]); x = nx; y = ny; };
  for (const [, cmd, rest] of path.matchAll(/([MLCQAZ])([^MLCQAZ]*)/g)) {
    const n = (rest.match(/-?[\d.]+/g) || []).map(Number);
    if (cmd === "Z") { cur.closed = true; continue; }
    const size = { M: 2, L: 2, Q: 4, C: 6, A: 7 }[cmd];
    for (let i = 0; i < n.length; i += size) {
      const a = n.slice(i, i + size);
      const [sx, sy] = [x, y];
      if (cmd === "M") { cur = { pts: [], closed: false }; out.push(cur); to(a[0], a[1]); }
      else if (cmd === "L") {
        const k = Math.max(1, Math.round(Math.hypot(a[0] - sx, a[1] - sy) / 6)); // short steps, so the wobble shows
        for (let j = 1; j <= k; j++) to(sx + ((a[0] - sx) * j) / k, sy + ((a[1] - sy) * j) / k);
      } else if (cmd === "Q") {
        for (let j = 1; j <= 8; j++) {
          const t = j / 8, u = 1 - t;
          to(u * u * sx + 2 * u * t * a[0] + t * t * a[2], u * u * sy + 2 * u * t * a[1] + t * t * a[3]);
        }
      } else if (cmd === "C") {
        for (let j = 1; j <= 14; j++) {
          const t = j / 14, u = 1 - t;
          const mix = (p, q, r, e) => u * u * u * p + 3 * u * u * t * q + 3 * u * t * t * r + t * t * t * e;
          to(mix(sx, a[0], a[2], a[4]), mix(sy, a[1], a[3], a[5]));
        }
      } else {
        // Circular arc: find the center, then walk around it
        const [r0, , , large, sweep, ex, ey] = a;
        const chord = Math.hypot(ex - sx, ey - sy);
        const r = Math.max(r0, chord / 2);
        const h = Math.sqrt(Math.max(0, r * r - (chord * chord) / 4)) * (large === sweep ? -1 : 1);
        const cx = (sx + ex) / 2 - (h * (ey - sy)) / chord;
        const cy = (sy + ey) / 2 + (h * (ex - sx)) / chord;
        const from = Math.atan2(sy - cy, sx - cx);
        let turn = Math.atan2(ey - cy, ex - cx) - from;
        if (sweep && turn < 0) turn += 2 * Math.PI;
        if (!sweep && turn > 0) turn -= 2 * Math.PI;
        const k = Math.max(4, Math.ceil(Math.abs(turn) / 0.2));
        for (let j = 1; j <= k; j++) to(cx + r * Math.cos(from + (turn * j) / k), cy + r * Math.sin(from + (turn * j) / k));
      }
    }
  }
  return out;
};

// Cut a line into dashes, for optional items
const dash = ({ pts, closed }, on, off) => {
  const all = closed ? [...pts, pts[0]] : pts;
  const out = [];
  let left = on, drawing = true, cur = [all[0]];
  for (let i = 1; i < all.length; i++) {
    let [ax, ay] = all[i - 1];
    const [bx, by] = all[i];
    let d = Math.hypot(bx - ax, by - ay);
    while (d > left) {
      ax += ((bx - ax) * left) / d; ay += ((by - ay) * left) / d;
      d -= left;
      if (drawing) { cur.push([ax, ay]); out.push({ pts: cur, closed: false }); }
      drawing = !drawing;
      cur = [[ax, ay]];
      left = drawing ? on : off;
    }
    left -= d;
    if (drawing) cur.push([bx, by]);
  }
  if (drawing && cur.length > 1) out.push({ pts: cur, closed: false });
  return out;
};

// Everything both card sizes draw with
const makePen = (width, height) => {
  const g = new DrawContext();
  g.size = new Size(width, height);
  g.opaque = false;
  g.respectScreenScale = true;

  const trace = (lines) => {
    const path = new Path();
    for (const { pts, closed } of lines) {
      pts.forEach(([x, y], i) => (i ? path.addLine(new Point(x, y)) : path.move(new Point(x, y))));
      if (closed) path.closeSubpath();
    }
    return path;
  };
  const fill = (lines, color) => { g.addPath(trace(lines)); g.setFillColor(new Color(color)); g.fillPath(); };
  const stroke = (lines, w, color = BROWN) => {
    g.addPath(trace(lines)); g.setStrokeColor(new Color(color)); g.setLineWidth(w); g.strokePath();
    // Round off the ends, like a marker
    g.setFillColor(new Color(color));
    for (const { pts, closed } of lines) {
      if (!closed) for (const [x, y] of [pts[0], pts[pts.length - 1]]) g.fillEllipse(new Rect(x - w / 2, y - w / 2, w, w));
    }
  };
  // SVG path on a 100×100 grid → card position, with an optional hand wobble and tilt
  const place = (path, { x, y, size, tilt = 0, grab = 0, wobble = 0 }) => {
    const k = size / 106, a = (tilt * Math.PI) / 180;
    return flatten(path).map(({ pts, closed }) => ({
      closed,
      pts: pts.map(([px, py]) => {
        const qx = px + wobble * (Math.sin(py / 7 + 1) + 0.6 * Math.sin(px / 4.5));
        const qy = py + wobble * (Math.sin(px / 8 + 2) + 0.6 * Math.sin(py / 5));
        const dx = (qx + 3) * k - size / 2, dy = (qy + 3) * k - grab;
        return [x + size / 2 + dx * Math.cos(a) - dy * Math.sin(a), y + grab + dx * Math.sin(a) + dy * Math.cos(a)];
      }),
    }));
  };
  const picture = async (name, at, optional) => {
    const custom = await customArt(name);
    if (custom) return g.drawImageInRect(custom, new Rect(at.x, at.y, at.size, at.size));
    const [shape, lines, color] = DRAWINGS[name];
    const pen = ((at.size < 40 ? 5 : 3.5) * at.size) / 106;
    const outline = place(shape, { ...at, wobble: 0.7 });
    if (!optional) fill(outline, color);
    stroke(optional ? outline.flatMap((l) => dash(l, (6 * at.size) / 106, (9 * at.size) / 106)) : outline, pen);
    if (lines) stroke(place(lines, { ...at, wobble: 0.7 }), pen);
  };
  const text = (str, x, y, w, size, { weight = "semibold", color = BROWN, align = "Left", lines = 1 } = {}) => {
    g.setFont(Font[`${weight}RoundedSystemFont`](size));
    g.setTextColor(new Color(color));
    g[`setTextAligned${align}`]();
    g.drawTextInRect(str, new Rect(x, y, w, size * 1.3 * lines));
  };

  // Cream card with one brown border that gets thicker and thinner, like a pen stroke
  const edge = (...a) => flatten(wobblyRect(width, height, ...a));
  const [thick, thin] = [edge(4, 26, 0.4, 0.8), edge(5, 24, 2.6, 1.1)];
  fill(thick, BROWN); fill(thin, BROWN); stroke(thick, 3); stroke(thin, 1.3);
  fill(edge(7.6, 22, 1.4, 0.7), CREAM);

  const clothesline = async (items, line, labelSize) => {
    const { x0, x1, y, sag } = line;
    stroke(flatten(`M${x0} ${y}Q${(x0 + x1) / 2} ${y + 2 * sag} ${x1} ${y}`), 1.8);
    for (const it of hang(items, line)) {
      await picture(it.name, { x: it.x - it.size / 2, y: it.y - 3 - it.grab, size: it.size, tilt: it.tilt, grab: it.grab }, it.optional);
      const peg = new Path();
      peg.addRoundedRect(new Rect(it.x - 2.4, it.y - 7.4, 4.8, 12.8), 1.5, 1.5);
      g.addPath(peg); g.setFillColor(new Color(GOLD)); g.fillPath();
      g.addPath(peg); g.setStrokeColor(new Color(BROWN)); g.setLineWidth(1.3); g.strokePath();
      if (labelSize) text(it.label, it.x - 48, it.labelY - 1, 96, labelSize, { color: SOFT, align: "Center" });
    }
  };

  // Sunrise → moon, filling up from 7am to midnight, with UV and what's next underneath.
  // Big outfit changes get two lines.
  const dayBar = (s, y) => {
    const tall = s.foot.length > 40;
    const top = tall ? y - 8 : y;
    const small = (path, size, x, color) => {
      const l = place(path, { x, y: top + 13 - size / 2, size: size * 1.06 });
      if (color) fill(l, color);
      stroke(l, (6 * size) / 100);
    };
    small("M28 70A22 22 0 0 1 72 70Z", 26, 22, GOLD);
    small("M8 70L92 70M50 24L50 34M19 39L26 46M81 39L74 46", 26, 22);
    small("M62 12A40 40 0 1 0 88 66A33 33 0 0 1 62 12Z", 22, 344, GOLD);
    const bar = (x, w, h) => { const b = new Path(); b.addRoundedRect(new Rect(x, top + 13 - h / 2, w, h), h / 2, h / 2); g.addPath(b); };
    bar(55.75, 280.5, 7.5); g.setStrokeColor(new Color(BROWN)); g.setLineWidth(1.5); g.strokePath();
    bar(55.75, Math.max(7.5, 280.5 * (s.progress / 100)), 7.5); g.setFillColor(new Color(BROWN)); g.fillPath();

    text(`UV ${s.uv}`, 56, top + (tall ? 24 : 23), 60, 12, s.uv >= 3 ? { weight: "bold" } : { color: SOFT });
    const style = { align: "Right", ...(s.change ? { weight: "bold" } : { color: SOFT }) };
    if (tall) {
      // Break at the space nearest the middle
      const mid = s.foot.length / 2;
      const at = [...s.foot].reduce((best, c, i) => (c === " " && Math.abs(i - mid) < Math.abs(best - mid) ? i : best), 0);
      text(s.foot.slice(0, at), 96, top + 24, 240, 11, style);
      text(s.foot.slice(at + 1), 96, top + 36.5, 240, 11, style);
    } else text(s.foot, 96, top + 23, 240, 12, style);
  };

  return { g, text, picture, clothesline, dayBar };
};

// Small keeps only what you need at a glance
const drawSmall = async (s, simulated) => {
  const { g, text, picture, clothesline } = makePen(184, 184);
  if (!s) {
    text("Couldn't load", 20, 74, 144, 14, { align: "Center" });
    text("the weather.", 20, 92, 144, 14, { align: "Center" });
    return g.getImage();
  }
  text(`${s.temp}°`, 20, 14, 110, 40, { weight: "heavy" });
  await picture(s.sky, s.sky === "sun" ? { x: 116, y: 12, size: 52 } : { x: 121, y: 17, size: 42 });
  await clothesline(s.items, SMALL_LINE, s.items.length > 3 ? 9 : 10);
  text(s.note, 12, 149, 160, 13.5, { align: "Center" });
  if (simulated) text("Simulated", 42, 163, 100, 8, { color: SOFT, align: "Center" });
  return g.getImage();
};

const drawMedium = async (s, simulated) => {
  const { g, text, picture, clothesline, dayBar } = makePen(388, 184);
  if (!s) {
    text("Couldn't load the weather.", 24, 82, 340, 15);
    return g.getImage();
  }
  text(s.title, 24, 21, 150, 15);
  const temp = `${s.temp}°`;
  text(temp, 24, 37, 130, 42, { weight: "heavy" });
  const tx = 24 + (temp.length - 1) * 25.5 + 16 + 12; // just past the temperature
  await picture(s.sky, s.sky === "sun" ? { x: tx - 5, y: 36, size: 51 } : { x: tx, y: 42, size: 40 });
  text(s.note, 24, 89, 152, 13);
  await clothesline(s.items, LINE, 11);
  dayBar(s, 129);
  if (simulated) text("Simulated", 24, 9.5, 100, 9, { color: SOFT });
  return g.getImage();
};

// Large has room for bigger clothes, the day's high and low, and every choice for each layer
const drawLarge = async (s, simulated, data, hour) => {
  const { g, text, picture, clothesline, dayBar } = makePen(388, 406);
  if (!s) {
    text("Couldn't load the weather.", 24, 190, 340, 17, { align: "Center" });
    return g.getImage();
  }
  const { now, tips } = advise(data, hour);
  const o = now.outfit;
  text(s.title, 26, 24, 220, 19);
  const temp = `${s.temp}°`;
  text(temp, 26, 44, 190, 64, { weight: "heavy" });
  const hx = 26 + (temp.length - 1) * 39 + 24 + 19;
  text(`High ${Math.round(data.daily.temperature_2m_max[0])}°`, hx, 66, 90, 14, { color: SOFT });
  text(`Low ${Math.round(data.daily.temperature_2m_min[0])}°`, hx, 85, 90, 14, { color: SOFT });
  await picture(s.sky, s.sky === "sun" ? { x: 262, y: 22, size: 104 } : { x: 268, y: 30, size: 88 });
  text(tips.some((t) => /Rain jacket/.test(t)) ? "Bring an umbrella & rain jacket!" : s.note, 26, 121, 330, 16);

  await clothesline(s.items, BIG_LINE, 13);

  // Every choice, layer by layer, centered between the clothes and the day bar
  const rows = SLOTS.filter(([k]) => o[k]).map(([k, label]) => [k === "mid" && !o.outer ? "Outer" : label, o[k]]);
  const from = Math.max(...hang(s.items, BIG_LINE).map((it) => it.labelY)) + 16;
  const to = s.foot.length > 40 ? 336 : 344;
  const start = from + (to - from - rows.length * 17) / 2;
  rows.forEach(([label, what], i) => {
    text(label, 26, start + i * 17, 50, 13, { weight: "bold" });
    text(what, 76, start + i * 17, 290, 13);
  });

  dayBar(s, 347);
  if (simulated) text("Simulated", 26, 11, 100, 9, { color: SOFT });
  return g.getImage();
};

const makeWidget = async (live, hour, size, simulated) => {
  const w = new ListWidget();
  w.backgroundColor = new Color(CREAM);
  w.setPadding(0, 0, 0, 0);
  const draw = { small: drawSmall, large: drawLarge }[size] || drawMedium;
  const img = w.addImage(await draw(live && summarize(live.data, hour), simulated, live && live.data, hour));
  img.applyFittingContentMode();
  img.centerAlignImage();
  return w;
};

// ───────────── Run ─────────────
let widget;
if (config.runsInWidget) {
  widget = await makeWidget(await loadLive(), new Date().getHours(), config.widgetFamily);
  widget.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);
  Script.setWidget(widget);
} else {
  // Inside the app: choose a size, then live weather or a simulated scenario to preview
  const size = await pick("Widget size", ["Small", "Medium", "Large"]);
  const choice = size && (await pick("Wahoo Weather", ["Live weather", ...Object.keys(PRESETS)]));
  if (choice === "Live weather") widget = await makeWidget(await loadLive(), new Date().getHours(), size.toLowerCase());
  else if (choice) {
    const p = PRESETS[choice];
    const t = (await pick("Time of day", [`${p.time} (preset)`, "Morning", "Afternoon", "Evening"])) || `${p.time} (preset)`;
    const time = t.endsWith("(preset)") ? p.time : t;
    widget = await makeWidget({ data: buildSim({ ...p, time }) }, SIM_HOURS[time], size.toLowerCase(), true);
  }
  if (widget) await widget[`present${size}`]();
}
Script.complete();
