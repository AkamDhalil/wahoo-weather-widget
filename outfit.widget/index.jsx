// What to wear today, wherever this Mac is (Charlottesville if its location is off). Data: Open-Meteo (no key).
const USE_MY_LOCATION = true; // false = always Charlottesville
const CHARLOTTESVILLE = { latitude: 38.0293, longitude: -78.4767 };

const forecastURL = ({ latitude, longitude }) =>
  `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
  "&current=temperature_2m,apparent_temperature,weather_code" +
  "&daily=temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min," +
  "precipitation_probability_max,uv_index_max,wind_speed_10m_max,weather_code" +
  "&hourly=apparent_temperature,precipitation_probability,wind_speed_10m" +
  "&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto&forecast_days=1";

const within = (ms, promise) =>
  Promise.race([promise, new Promise((_, no) => setTimeout(() => no(new Error("Timed out")), ms))]);

// The last place we knew, else Charlottesville
const PLACE_KEY = "outfitWidgetPlace";
const lastPlace = () => {
  try { return JSON.parse(localStorage.getItem(PLACE_KEY)) || CHARLOTTESVILLE; } catch (e) { return CHARLOTTESVILLE; }
};

// Where this Mac is now, rounded to about half a mile, which is plenty for weather
const currentPlace = () => new Promise((yes, no) => {
  if (!window.geolocation) return no(new Error("No location"));
  window.geolocation.getCurrentPosition((found) => {
    const { latitude, longitude } = (found && (found.position || found).coords) || {};
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return no(new Error("No location"));
    const round = (n) => Math.round(n * 100) / 100;
    const place = { latitude: round(latitude), longitude: round(longitude) };
    localStorage.setItem(PLACE_KEY, JSON.stringify(place));
    yes(place);
  });
});

const forecast = async (place) => (await within(15000, fetch(forecastURL(place)))).text();

export const command = async (dispatch) => {
  if (!USE_MY_LOCATION) return forecast(CHARLOTTESVILLE);
  // Übersicht never reports location errors, so no answer in 10 seconds means use the last place for now
  const here = currentPlace();
  try {
    return await forecast(await within(10000, here));
  } catch (e) {
    // If the answer comes late (say, you just tapped Allow), switch to it as soon as it does
    here.then(forecast).then((output) => dispatch({ type: "UB/COMMAND_RAN", output })).catch(() => {});
    return forecast(lastPlace());
  }
};
export const refreshFrequency = 30 * 60 * 1000; // every 30 min, so it is fresh each morning

// Look: warm cream card, dark brown ink, hand-drawn frame (see Frame below)
const CREAM = "#FEFAEF";
const BROWN = "#4B2E1E";

export const className = `
  top: 24px;
  left: 24px;
  width: 388px;
  box-sizing: border-box;
  isolation: isolate;
  color: ${BROWN};
  font-family: ui-rounded, "SF Pro Rounded", -apple-system, BlinkMacSystemFont, sans-serif;
  font-weight: 600;
  -webkit-font-smoothing: antialiased;
  .card { position: relative; height: 184px; }
  .card > * { position: absolute; }
  .line { left: 0; top: 0; }
  .main { left: 24px; top: 22px; white-space: nowrap; }
  .title { font-size: 15px; line-height: 1.17; }
  .now { display: flex; align-items: center; gap: 8px; }
  .temp { font-size: 42px; font-weight: 800; line-height: 1.05; letter-spacing: -.02em; }
  .bigsun { margin: -6px -5px; }
  .note { margin-top: 6px; font-size: 13px; line-height: 1.2; }
  .peg { width: 6px; height: 14px; box-sizing: border-box; border-radius: 2px; background: #E3B262; border: 1.3px solid ${BROWN}; }
  .label { width: 80px; text-align: center; font-size: 11px; line-height: 1.1; white-space: nowrap; color: #7A5A45; }
  .day { left: 22px; right: 22px; top: 129px; display: flex; align-items: center; gap: 7px; }
  .day svg { display: block; flex: none; }
  .bar { flex: 1; height: 9px; box-sizing: border-box; border: 1.5px solid ${BROWN}; border-radius: 9px; overflow: hidden; }
  .bar > div { height: 100%; background: ${BROWN}; }
  .foot { left: 56px; right: 52px; top: 153px; display: flex; justify-content: space-between; font-size: 12px; line-height: 1.2; white-space: nowrap; color: #7A5A45; }
  .day.tall { top: 121px; }
  .foot.tall { top: 146px; font-size: 11px; line-height: 1.15; }
  .foot.tall > :last-child { width: 205px; white-space: normal; text-align: right; text-wrap: balance; }
  .strong { color: ${BROWN}; font-weight: 700; }
  .error { left: 24px; top: 82px; font-size: 15px; }
  .frame { position: absolute; top: 0; left: 0; width: 100%; height: 100%; z-index: -1; }
  .art { display: block; flex: none; }
  .gear { right: 25px; top: 151px; font-size: 14px; line-height: 1; cursor: pointer; color: #7A5A45; opacity: 0; transition: opacity .15s; }
  &:hover .gear, .gear.on { opacity: 1; }
  .gear:hover { color: ${BROWN}; }
  .simpill { left: 24px; top: 1px; font-size: 10px; line-height: 1.2; background: ${BROWN}; color: ${CREAM}; padding: 2px 8px; border-radius: 999px; }
  .opts { margin: 0 24px; padding: 8px 0 20px; border-top: 1.5px dashed #C9AE92; accent-color: ${BROWN}; }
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
  sunscreen: ["M38 8L62 8L62 24L70 32L70 92L30 92L30 32L38 24Z", "M38 24L62 24M30 46L70 46M30 78L70 78M50 54L50 57M50 67L50 70M42 62L45 62M55 62L58 62", "#F0C24B"],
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

// ───────────── The card: what fits on one wide line ─────────────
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
const LINE = { x0: 178, x1: 374, y: 24, sag: 10 };
const hang = (items) => {
  const { x0, x1, y, sag } = LINE;
  const n = items.length;
  const share = ({ name }) => n < 4 ? 1 : name === "sunscreen" ? 0.7 : name === "windbreaker" ? 1.45 :
    name === "tee" && items.some((i) => i.name === "windbreaker") ? 0.8 : 1;
  const step = (x1 - x0 - 8) / items.reduce((a, i) => a + share(i), 0);
  const full = n > 4 ? 46 : n > 3 ? 52 : n === 3 ? 64 : 80;
  let used = 0;
  return items.map((it, i) => {
    const x = x0 + 4 + step * (used + share(it) / 2);
    used += share(it);
    const t = (x - x0) / (x1 - x0);
    const size = it.name === "sunscreen" ? full * 0.58 : full;
    const lineY = y + 4 * t * (1 - t) * sag;
    const grab = ((TOP[it.name] + 3) * size) / 106;
    return { ...it, x, y: lineY, size, tilt: [-4, 3, -2, 4, -3][i % 5], grab,
      labelY: lineY - 3 - grab + ((BOTTOM[it.name] + 3) * size) / 106 + 5, label: it.name === "sunscreen" && n > 3 ? "SPF" : LABELS[it.name] };
  });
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

export const initialState = { output: null, error: null, menu: false, sim: loadSim() };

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

const Card = ({ data, hour }) => {
  const s = summarize(data, hour);
  const { x0, x1, y, sag } = LINE;
  const tall = s.foot.length > 40 ? " tall" : ""; // big outfit changes need two lines
  return [
    <svg key="line" className="line" width="388" height="184" aria-hidden="true">
      <path d={`M${x0} ${y}Q${(x0 + x1) / 2} ${y + 2 * sag} ${x1} ${y}`} fill="none" stroke={BROWN} strokeWidth="1.8" strokeLinecap="round" />
    </svg>,
    <div key="main" className="main">
      <div className="title">{s.title}</div>
      <div className="now">
        <div className="temp">{s.temp}°</div>
        {s.sky === "sun" ? <div className="bigsun"><Art name="sun" size={51} /></div> : <Art name={s.sky} size={40} />}
      </div>
      <div className="note">{s.note}</div>
    </div>,
    ...hang(s.items).flatMap((it) => [
      <div key={it.name} style={{ left: it.x - it.size / 2, top: it.y - 3 - it.grab, transform: `rotate(${it.tilt}deg)`, transformOrigin: `50% ${it.grab}px` }}>
        <Art name={it.name} size={it.size} optional={it.optional} />
      </div>,
      <div key={`${it.name}-peg`} className="peg" style={{ left: it.x - 3, top: it.y - 8 }} />,
      <div key={`${it.name}-label`} className="label" style={{ left: it.x - 40, top: it.labelY }}>{it.label}</div>,
    ]),
    <div key="day" className={`day${tall}`}>
      <svg width="26" height="26" viewBox="0 0 100 100" stroke={BROWN} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M28 70A22 22 0 0 1 72 70Z" fill="#E3B262" />
        <path d="M8 70L92 70M50 24L50 34M19 39L26 46M81 39L74 46" fill="none" />
      </svg>
      <div className="bar"><div style={{ width: `${s.progress}%` }} /></div>
      <svg width="22" height="22" viewBox="0 0 100 100" aria-hidden="true">
        <path d="M62 12A40 40 0 1 0 88 66A33 33 0 0 1 62 12Z" fill="#E3B262" stroke={BROWN} strokeWidth="6" strokeLinejoin="round" />
      </svg>
    </div>,
    <div key="foot" className={`foot${tall}`}>
      <span className={s.uv >= 3 ? "strong" : ""}>UV {s.uv}</span>
      <span className={s.change ? "strong" : ""}>{s.foot}</span>
    </div>,
  ];
};

export const render = ({ output, error, menu, sim }, dispatch) => {
  let data = null;
  if (sim.on) data = buildSim(sim);
  else if (!error) { try { data = JSON.parse(output); } catch (e) {} }
  const ok = data && data.daily && data.hourly;
  return (
    <div>
      <Frame />
      <div className="card">
        {ok ? <Card data={data} hour={sim.on ? SIM_HOURS[sim.time] : new Date().getHours()} />
          : <div className="error">{output === null && !error ? "Getting the weather…" : "Couldn't load weather."}</div>}
        {sim.on && <div className="simpill">Simulated</div>}
        <div className={menu || sim.on ? "gear on" : "gear"} onClick={() => dispatch({ type: "MENU" })}>{menu ? "✕" : "⚙\uFE0E"}</div>
      </div>
      {menu && <Options sim={sim} dispatch={dispatch} />}
    </div>
  );
};
