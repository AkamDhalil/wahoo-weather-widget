// Morning outfit advisor — Charlottesville, VA (UVA). Data: Open-Meteo (no key).
const URL =
  "https://api.open-meteo.com/v1/forecast?latitude=38.0293&longitude=-78.4767" +
  "&current=temperature_2m,apparent_temperature,weather_code" +
  "&daily=temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min," +
  "precipitation_probability_max,uv_index_max,wind_speed_10m_max,weather_code" +
  "&hourly=apparent_temperature,precipitation_probability,wind_speed_10m" +
  "&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=America%2FNew_York&forecast_days=1";

export const command = `curl -s --max-time 15 "${URL}"`;
export const refreshFrequency = 30 * 60 * 1000; // every 30 min, so it is fresh each morning

// Look: warm cream card, dark brown ink, hand-drawn frame (see Frame below)
const CREAM = "#FEFAEF";
const BROWN = "#4B2E1E";

export const className = `
  top: 24px;
  left: 24px;
  width: 300px;
  box-sizing: border-box;
  padding: 24px 22px 20px;
  isolation: isolate;
  color: ${BROWN};
  font-family: ui-rounded, "SF Pro Rounded", -apple-system, BlinkMacSystemFont, sans-serif;
  -webkit-font-smoothing: antialiased;
  .city { font-size: 13px; font-weight: 500; color: #7A5A45; }
  .now { display: flex; align-items: center; justify-content: space-between; margin: 4px 0; }
  .temp { font-size: 56px; font-weight: 600; line-height: 1; letter-spacing: -.02em; }
  .hl { font-size: 13px; color: #7A5A45; }
  .title { font-size: 21px; font-weight: 700; margin: 16px 0 8px; }
  .clothes { display: flex; gap: 6px; margin: 0 -4px 10px; }
  .slot { display: flex; gap: 4px; font-size: 14px; line-height: 1.35; margin: 4px 0; }
  .slot > b { width: 46px; flex: none; font-weight: 700; }
  .later { background: #F3E6D0; border-radius: 14px; padding: 10px 12px; margin-top: 12px; font-size: 13px; line-height: 1.4; }
  .tip { display: flex; align-items: center; gap: 8px; font-size: 14px; line-height: 1.3; margin-top: 10px; }
  .foot { font-size: 11px; color: #7A5A45; margin-top: 12px; }
  .frame { position: absolute; top: 0; left: 0; width: 100%; height: 100%; z-index: -1; }
  .art { display: block; flex: none; }
  .gear { position: absolute; top: 20px; right: 22px; font-size: 16px; line-height: 1; cursor: pointer; color: #7A5A45; }
  .gear:hover { color: ${BROWN}; }
  .simpill { display: inline-block; font-size: 11px; font-weight: 600; background: ${BROWN}; color: ${CREAM};
             padding: 2px 9px; border-radius: 999px; margin-bottom: 6px; }
  .opts { margin-top: 12px; padding-top: 10px; border-top: 1.5px dashed #C9AE92; accent-color: ${BROWN}; }
  .row { display: flex; align-items: center; gap: 8px; font-size: 12px; margin: 6px 0; }
  .row > span:first-child { width: 64px; color: #7A5A45; }
  .row input[type=range] { flex: 1; min-width: 0; }
  .row select { flex: 1; font: inherit; color: ${BROWN}; }
  .val { width: 48px; text-align: right; font-variant-numeric: tabular-nums; }
`;

// ───────────── Hand-drawn frame ─────────────
// One closed, slightly wobbly rounded rectangle, traced for the card's exact size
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

// Redraw whenever the card changes size (new outfit, menu opened)
const traceFrame = (svg) => {
  if (!svg) return;
  const draw = () => {
    const { width: w, height: h } = svg.getBoundingClientRect();
    if (!w || !h) return;
    const thick = wobblyRect(w, h, 7, 26, 0.4, 0.8);
    const thin = wobblyRect(w, h, 8, 24, 2.6, 1.1);
    [thin, thick, thick + thin, thin].forEach((d, i) => svg.children[i].setAttribute("d", d));
  };
  draw();
  new ResizeObserver(draw).observe(svg);
};

// Two wobbly outlines with the space between them inked in (even-odd fill), so the border is
// one solid line that gets thicker and thinner like a real pen stroke, with no gaps
const Frame = () => (
  <svg className="frame" ref={traceFrame} aria-hidden="true">
    <path fill={CREAM} />
    <path fill={CREAM} stroke={BROWN} strokeWidth="3" strokeLinejoin="round" />
    <path fill={BROWN} fillRule="evenodd" />
    <path fill="none" stroke={BROWN} strokeWidth="1.3" strokeLinejoin="round" />
  </svg>
);

// ───────────── Drawings: [filled shapes, pen lines, fill color] on a 100×100 grid ─────────────
const ART = {
  tee: ["M30 14L8 28L16 46L26 41L26 90L74 90L74 41L84 46L92 28L70 14C64 24 36 24 30 14Z", "M26 41L26 35M74 41L74 35", "#D98B5F"],
  longsleeve: ["M32 14L16 24L6 78L19 81L27 48L27 90L73 90L73 48L81 81L94 78L84 24L68 14C62 23 38 23 32 14Z", "M8 70L21 73M92 70L79 73", "#D98B5F"],
  hoodie: ["M34 16C34 2 66 2 66 16L80 22L94 76L82 80L74 50L74 90L26 90L26 50L18 80L6 76L20 22Z", "M34 16C36 30 64 30 66 16M44 27L44 42M56 27L56 42M33 78L40 62L60 62L67 78", "#93A585"],
  quarterzip: ["M38 8L62 8L65 18L81 24L94 77L81 80L74 50L74 90L26 90L26 50L19 80L6 77L19 24L35 18Z", "M35 18C42 24 58 24 65 18M50 10L50 42M26 82L74 82", "#93A585"],
  flannel: ["M34 14L18 22L6 76L19 80L26 50L26 90L74 90L74 50L81 80L94 76L82 22L66 14L50 26Z", "M50 26L50 90M38 20L38 90M62 20L62 90M26 44L74 44M26 62L74 62M26 78L74 78", "#C4694F"],
  puffer: ["M36 10L64 10L66 17L82 23L94 74L80 79L75 56L75 90L25 90L25 56L20 79L6 74L18 23L34 17Z", "M50 12L50 90M26 34L74 34M25 48L75 48M25 62L75 62M25 76L75 76M14 42L22 45M10 58L20 61M86 42L78 45M90 58L80 61", "#E3B262"],
  windbreaker: ["M36 10L64 10L66 17L82 23L94 74L80 79L75 56L75 90L25 90L25 56L20 79L6 74L18 23L34 17Z", "M50 12L50 90M24 42L50 52L76 42M32 70L41 77M68 70L59 77", "#8FAEB5"],
  shorts: ["M24 18L76 18L86 78L55 78L50 44L45 78L14 78Z", "M23 28L77 28M50 28L50 44", "#C9AE92"],
  hat: ["M18 64C18 18 82 18 82 64ZM12 64L88 64L88 82L12 82ZM42 18A8 8 0 1 0 58 18A8 8 0 1 0 42 18Z", "M30 65L30 81M44 65L44 81M58 65L58 81M72 65L72 81", "#C4694F"],
  umbrella: ["M6 50C10 12 90 12 94 50C86 42 74 42 66 50C60 42 40 42 34 50C26 42 14 42 6 50Z", "M50 45L50 82C50 92 36 92 36 82", "#C4694F"],
  raincoat: ["M34 16C34 2 66 2 66 16L80 22L94 72L82 76L74 50L78 94L22 94L26 50L18 76L6 72L20 22Z", "M34 16C36 30 64 30 66 16M50 27L50 94M32 68L42 68M58 68L68 68", "#E3B262"],
  sunglasses: ["M8 40L44 40C44 66 12 66 8 40ZM56 40L92 40C88 66 56 66 56 40Z", "M44 44C48 39 52 39 56 44M8 41L3 36M92 41L97 36", "#C9AE92"],
  sun: ["M30 50A20 20 0 1 0 70 50A20 20 0 1 0 30 50Z", "M50 10L50 20M50 80L50 90M10 50L20 50M80 50L90 50M22 22L29 29M71 71L78 78M22 78L29 71M71 29L78 22", "#E3B262"],
  cloud: ["M26 72A17 17 0 0 1 28 38A23 23 0 0 1 72 36A18 18 0 0 1 76 72Z", "", "#EADBC6"],
  partly: ["M44 34A17 17 0 1 1 78 34A17 17 0 1 1 44 34ZM22 80A15 15 0 0 1 24 50A20 20 0 0 1 62 48A16 16 0 0 1 66 80Z", "M61 4L61 10M86 34L92 34M80 14L85 9", "#E3B262"],
  fog: ["M26 56A15 15 0 0 1 28 26A21 21 0 0 1 70 24A16 16 0 0 1 74 56Z", "M16 68L76 68M28 80L88 80M20 92L64 92", "#EADBC6"],
  rain: ["M26 60A15 15 0 0 1 28 30A21 21 0 0 1 70 28A16 16 0 0 1 74 60Z", "M34 70L29 84M52 70L47 84M70 70L65 84", "#A9C0C4"],
  snow: ["M26 60A15 15 0 0 1 28 30A21 21 0 0 1 70 28A16 16 0 0 1 74 60Z", "M32 71L32 81M27 76L37 76M50 79L50 89M45 84L55 84M68 71L68 81M63 76L73 76", "#EADBC6"],
  storm: ["M26 60A15 15 0 0 1 28 30A21 21 0 0 1 70 28A16 16 0 0 1 74 60Z", "M54 62L42 78L56 78L46 94", "#B9A99B"],
};

// The filter nudges every line a little so shapes look drawn by hand. Optional items are dashed outlines.
const Art = ({ name, size, optional }) => {
  const [shape, lines, fill] = ART[name];
  const id = `wobble-${name}-${size}`;
  return (
    <svg className="art" width={size} height={size} viewBox="-3 -3 106 106" aria-hidden="true">
      <filter id={id} x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" />
        <feDisplacementMap in="SourceGraphic" scale="6" xChannelSelector="R" yChannelSelector="G" />
      </filter>
      <g filter={`url(#${id})`} stroke={BROWN} strokeWidth={size < 40 ? 5 : 3.5} strokeLinecap="round" strokeLinejoin="round">
        <path d={shape} fill={optional ? "none" : fill} strokeDasharray={optional ? "6 7" : undefined} />
        <path d={lines} fill="none" />
      </g>
    </svg>
  );
};

const sky = (c) =>
  c === 0 ? "sun" : c <= 2 ? "partly" : c === 3 ? "cloud" : c <= 48 ? "fog" :
  c <= 67 ? "rain" : c <= 77 ? "snow" : c <= 82 ? "rain" : c <= 86 ? "snow" : "storm";

// Drawings for one slot, named after the first item on its line
const clothes = (v) =>
  v === "Tee & shorts" ? ["tee", "shorts"] :
  [{ tee: "tee", long: "longsleeve", hoodie: "hoodie", quarter: "quarterzip", flannel: "flannel",
     puffer: "puffer", windbreaker: "windbreaker", hat: "hat" }[v.split(/[ ,]/)[0].toLowerCase()]].filter(Boolean);

const tipArt = (s) =>
  /umbrella/.test(s) ? "umbrella" : /Rain jacket/.test(s) ? "raincoat" : /Sunglasses/.test(s) ? "sunglasses" : "windbreaker";

// Headings and tips start with an emoji in the shared outfit logic; this widget draws its own art instead
const plain = (s) => s.replace(/^[^A-Za-z]+/, "");

// Layer model — every item belongs to exactly ONE slot, one item per slot:
//   Base:  tee, long sleeve
//   Mid:   hoodie, crewneck, quarter zip, flannel, jean jacket   (never stacked)
//   Outer: puffer, light jacket, windbreaker
// Tier is chosen from a window's average feels-like temp. "or" = pick one.
// Anything worn over the base → base is always "Tee or long sleeve"
const tier = (f) => {
  const o = tierRaw(f);
  if (o.mid || o.outer) o.base = "Tee or long sleeve";
  return o;
};

const tierRaw = (f) => {
  if (f < 32) return { level: 0, t: "🥶 Bundle up", base: "Long sleeve", mid: "Hoodie or crewneck", outer: "Puffer", extras: "Hat & gloves" };
  if (f < 45) return { level: 1, t: "🧥 Layer up", base: "Tee or long sleeve", mid: "Hoodie, crewneck, or quarter zip", outer: "Puffer or light jacket" };
  if (f < 55) return { level: 2, t: "🧶 Layer up", base: "Tee or long sleeve", mid: "Hoodie, crewneck, or quarter zip", outer: "Windbreaker (optional)" };
  if (f < 65) return { level: 3, t: "🍂 One light layer", base: "Tee", mid: "Quarter zip, flannel, or jean jacket" };
  if (f < 75) return { level: 4, t: "👕 T-shirt weather", base: "Tee", mid: "Flannel (optional)" };
  if (f < 80) return { level: 5, t: "👕 T-shirt weather", base: "Tee" };
  return { level: 6, t: "🩳 Stay cool", base: "Tee & shorts" };
};

const SLOTS = [["base", "Base"], ["mid", "Mid"], ["outer", "Outer"], ["extras", "Extras"]];

const WINDOWS = [
  { name: "Morning", when: "7–10am", from: 7, to: 10, next: "afternoon" },
  { name: "Afternoon", when: "11am–6pm", from: 11, to: 18, next: "evening" },
  { name: "Evening", when: "7pm–12am", from: 19, to: 23, next: null },
];

const SIGNIFICANT = 10; // °F change in average feels-like before we suggest shedding/adding

const stats = (h, w) => {
  const idx = h.time.map((_, i) => i).filter((i) => {
    const hr = parseInt(h.time[i].slice(11, 13), 10);
    return hr >= w.from && hr <= w.to;
  });
  const temps = idx.map((i) => h.apparent_temperature[i]);
  const avg = temps.reduce((a, b) => a + b, 0) / temps.length;
  return {
    ...w,
    lo: Math.min(...temps),
    hi: Math.max(...temps),
    avg,
    rain: Math.max(...idx.map((i) => h.precipitation_probability[i])),
    wind: Math.max(...idx.map((i) => h.wind_speed_10m[i])),
    outfit: tier(avg),
  };
};

// What changes going from outfit a → b, slot by slot. Base layer is skipped
// (you don't change your shirt midday); optional items count as nothing.
const diff = (a, b) => {
  const real = (v) => (v && !v.includes("(optional)") ? v : null);
  const lines = [];
  for (const [k] of SLOTS.slice(1)) {
    const x = real(a[k]);
    const y = real(b[k]);
    if (x && !y) lines.push(["Take off", x]);
    else if (!x && y) lines.push(["Add", y]);
    else if (x && y && x !== y) {
      // Only items you'd actually need to change out of (e.g. a quarter zip can stay on)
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
  // Raining right now (drizzle, rain, showers, thunderstorm), whatever the forecast % says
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

// ───────────── Simulation / test mode ─────────────
const SKY = [["Sunny", 0], ["Partly cloudy", 2], ["Cloudy", 3], ["Fog", 45], ["Drizzle", 53], ["Rain", 63], ["Snow", 73], ["Storm", 95]];
const SIM_HOURS = { Morning: 8, Afternoon: 14, Evening: 20 };
const DEFAULT_SIM = { on: false, time: "Morning", morning: 40, afternoon: 60, evening: 48, rain: 0, wind: 5, uv: 3, sky: 0 };
const PRESETS = {
  "Rainy morning": { time: "Morning", morning: 50, afternoon: 55, evening: 50, rain: 80, wind: 10, uv: 1, sky: 63 },
  "Cold snap": { time: "Morning", morning: 15, afternoon: 25, evening: 18, rain: 0, wind: 12, uv: 2, sky: 3 },
  "Snow day": { time: "Morning", morning: 24, afternoon: 30, evening: 22, rain: 90, wind: 15, uv: 1, sky: 73 },
  "Big warm-up": { time: "Morning", morning: 38, afternoon: 68, evening: 55, rain: 0, wind: 5, uv: 5, sky: 0 },
  "Cold evening": { time: "Afternoon", morning: 45, afternoon: 62, evening: 40, rain: 10, wind: 8, uv: 4, sky: 2 },
  "Windy": { time: "Morning", morning: 50, afternoon: 55, evening: 48, rain: 10, wind: 30, uv: 3, sky: 3 },
  "Hot & sunny": { time: "Afternoon", morning: 75, afternoon: 90, evening: 80, rain: 0, wind: 5, uv: 9, sky: 0 },
};

// Turn the menu's values into the same shape the Open-Meteo API returns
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

const LS_KEY = "outfitWidgetSim";
const loadSim = () => {
  try { return { ...DEFAULT_SIM, ...JSON.parse(localStorage.getItem(LS_KEY) || "{}") }; } catch (e) { return DEFAULT_SIM; }
};
const saveSim = (s) => { try { localStorage.setItem(LS_KEY, JSON.stringify(s)); } catch (e) {} };

export const initialState = { output: "", error: null, menu: false, sim: loadSim() };

export const updateState = (event, prev) => {
  switch (event.type) {
    case "UB/COMMAND_RAN": return { ...prev, output: event.output, error: event.error };
    case "MENU": return { ...prev, menu: !prev.menu };
    case "SIM": {
      const sim = { ...prev.sim, ...event.patch };
      saveSim(sim);
      return { ...prev, sim };
    }
    default: return prev;
  }
};

const Slider = ({ label, k, min, max, unit, sim, dispatch }) => (
  <div className="row">
    <span>{label}</span>
    <input type="range" min={min} max={max} value={sim[k]}
      onChange={(e) => dispatch({ type: "SIM", patch: { [k]: +e.target.value } })} />
    <span className="val">{sim[k]}{unit}</span>
  </div>
);

const Options = ({ sim, dispatch }) => (
  <div className="opts">
    <div className="row">
      <span>Simulate</span>
      <input type="checkbox" checked={sim.on} onChange={(e) => dispatch({ type: "SIM", patch: { on: e.target.checked } })} />
      <span className="val">{sim.on ? "On" : "Off"}</span>
    </div>
    <div className="row">
      <span>Preset</span>
      <select value="" onChange={(e) => e.target.value && dispatch({ type: "SIM", patch: { ...PRESETS[e.target.value], on: true } })}>
        <option value="">Choose…</option>
        {Object.keys(PRESETS).map((p) => <option key={p} value={p}>{p}</option>)}
      </select>
    </div>
    <div className="row">
      <span>Time</span>
      <select value={sim.time} onChange={(e) => dispatch({ type: "SIM", patch: { time: e.target.value } })}>
        {Object.keys(SIM_HOURS).map((t) => <option key={t}>{t}</option>)}
      </select>
    </div>
    <div className="row">
      <span>Sky</span>
      <select value={sim.sky} onChange={(e) => dispatch({ type: "SIM", patch: { sky: +e.target.value } })}>
        {SKY.map(([n, c]) => <option key={c} value={c}>{n}</option>)}
      </select>
    </div>
    <Slider label="Morning" k="morning" min={0} max={100} unit="°" sim={sim} dispatch={dispatch} />
    <Slider label="Afternoon" k="afternoon" min={0} max={100} unit="°" sim={sim} dispatch={dispatch} />
    <Slider label="Evening" k="evening" min={0} max={100} unit="°" sim={sim} dispatch={dispatch} />
    <Slider label="Rain" k="rain" min={0} max={100} unit="%" sim={sim} dispatch={dispatch} />
    <Slider label="Wind" k="wind" min={0} max={50} unit=" mph" sim={sim} dispatch={dispatch} />
    <Slider label="UV" k="uv" min={0} max={11} unit="" sim={sim} dispatch={dispatch} />
  </div>
);

export const render = ({ output, error, menu, sim }, dispatch) => {
  const gear = <div className="gear" onClick={() => dispatch({ type: "MENU" })}>{menu ? "✕" : "⚙\uFE0E"}</div>;
  const panel = menu && <Options sim={sim} dispatch={dispatch} />;

  let data;
  let hour;
  if (sim.on) {
    data = buildSim(sim);
    hour = SIM_HOURS[sim.time];
  } else {
    try { data = JSON.parse(output); } catch (e) { data = null; }
  }
  if (!sim.on && (error || !data || !data.daily)) {
    return <div><Frame />{gear}<div className="city">Charlottesville</div><div className="item">Couldn't load weather.</div>{panel}</div>;
  }
  const { current: c, daily: d } = data;
  const t = sim.on ? "Simulated" : `Updated ${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
  return (
    <div>
      <Frame />
      {gear}
      {sim.on && <div className="simpill">Simulated · {sim.time}</div>}
      <div className="city">Charlottesville · UVA</div>
      <div className="now">
        <div className="temp">{Math.round(c.temperature_2m)}°</div>
        <Art name={sky(c.weather_code)} size={72} />
      </div>
      <div className="hl">
        H {Math.round(d.temperature_2m_max[0])}° · L {Math.round(d.temperature_2m_min[0])}° · feels {Math.round(c.apparent_temperature)}° · UV {Math.round(d.uv_index_max[0])}
      </div>
      {(() => {
        const { now, later, tips } = advise(data, hour);
        const o = now.outfit;
        const slots = SLOTS.filter(([k]) => o[k]);
        const art = slots.flatMap(([k]) => clothes(o[k]).map((name) => ({ name, optional: o[k].includes("(optional)") })));
        return (
          <div>
            <div className="title">{plain(o.t)}</div>
            <div className="clothes">
              {art.map((a) => <Art key={a.name} {...a} size={art.length > 3 ? 60 : 76} />)}
            </div>
            {slots.map(([k, label]) => (
              // With no outer layer, the mid layer IS the outer layer
              <div className="slot" key={k}><b>{k === "mid" && !o.outer ? "Outer" : label}</b><span>{o[k]}</span></div>
            ))}
            {later && (
              <div className="later">
                <b>{plain(later.head)}</b>
                {later.lines.map(([k, v], j) => <div key={j}>{k}: {v}</div>)}
              </div>
            )}
            {tips.map((s, i) => <div className="tip" key={i}><Art name={tipArt(s)} size={30} /><span>{plain(s)}</span></div>)}
          </div>
        );
      })()}
      <div className="foot">{t}</div>
      {panel}
    </div>
  );
};
