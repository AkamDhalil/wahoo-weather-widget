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

export const className = `
  top: 24px;
  left: 24px;
  width: 300px;
  padding: 18px 20px;
  border-radius: 20px;
  background: rgba(20, 24, 34, 0.55);
  -webkit-backdrop-filter: blur(24px);
  color: #fff;
  font-family: -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif;
  box-shadow: 0 8px 32px rgba(0,0,0,0.25);
  .city { font-size: 12px; letter-spacing: .08em; text-transform: uppercase; opacity: .65; }
  .now { display: flex; align-items: center; justify-content: space-between; margin: 6px 0 2px; }
  .temp { font-size: 52px; font-weight: 200; line-height: 1; }
  .icon { font-size: 44px; }
  .hl { font-size: 13px; opacity: .75; margin-bottom: 12px; }
  .rule { height: 1px; background: rgba(255,255,255,.18); margin: 4px 0 10px; }
  .title { font-size: 12px; font-weight: 600; opacity: .65; margin-bottom: 6px; }
  .item { font-size: 14px; line-height: 1.5; }
  .list { margin: 2px 0 6px; padding-left: 18px; font-size: 13px; opacity: .85; }
  .period { margin-bottom: 8px; }
  .phead { display: flex; justify-content: space-between; font-size: 11px; font-weight: 600;
           letter-spacing: .06em; text-transform: uppercase; opacity: .7; margin-bottom: 2px; }
  .when { font-weight: 400; opacity: .8; text-transform: none; letter-spacing: 0; }
  .foot { font-size: 10px; opacity: .45; margin-top: 12px; }
  .gear { position: absolute; top: 12px; right: 14px; font-size: 14px; cursor: pointer; opacity: .6; }
  .gear:hover { opacity: 1; }
  .simpill { display: inline-block; font-size: 10px; font-weight: 700; letter-spacing: .06em;
             background: #e5484d; color: #fff; padding: 2px 8px; border-radius: 999px; margin-bottom: 6px; }
  .opts { margin-top: 12px; padding-top: 10px; border-top: 1px solid rgba(255,255,255,.18); }
  .row { display: flex; align-items: center; gap: 8px; font-size: 12px; margin: 6px 0; }
  .row > span:first-child { width: 64px; opacity: .75; }
  .row input[type=range] { flex: 1; }
  .row select { flex: 1; font-size: 12px; }
  .val { width: 48px; text-align: right; opacity: .85; font-variant-numeric: tabular-nums; }
`;

const icon = (c) =>
  c === 0 ? "☀️" : c <= 2 ? "🌤️" : c === 3 ? "☁️" : c <= 48 ? "🌫️" :
  c <= 57 ? "🌦️" : c <= 67 ? "🌧️" : c <= 77 ? "❄️" : c <= 82 ? "🌧️" :
  c <= 86 ? "🌨️" : "⛈️";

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
  if (wi < 2 && data.daily.uv_index_max[0] >= 6) tips.push("🕶️ Sunglasses & sunscreen");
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
  const gear = <div className="gear" onClick={() => dispatch({ type: "MENU" })}>{menu ? "✕" : "⚙️"}</div>;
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
    return <div>{gear}<div className="city">Charlottesville</div><div className="item">Couldn't load weather.</div>{panel}</div>;
  }
  const { current: c, daily: d } = data;
  const t = sim.on ? "Simulated" : `Updated ${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
  return (
    <div>
      {gear}
      {sim.on && <div className="simpill">SIMULATED · {sim.time}</div>}
      <div className="city">Charlottesville · UVA</div>
      <div className="now">
        <div className="temp">{Math.round(c.temperature_2m)}°</div>
        <div className="icon">{icon(c.weather_code)}</div>
      </div>
      <div className="hl">
        H {Math.round(d.temperature_2m_max[0])}° · L {Math.round(d.temperature_2m_min[0])}° · feels {Math.round(c.apparent_temperature)}° · UV {Math.round(d.uv_index_max[0])}
      </div>
      <div className="rule" />
      <div className="title">WHAT TO WEAR</div>
      {(() => {
        const { now, later, tips } = advise(data, hour);
        const o = now.outfit;
        return (
          <div>
            <div className="period">
              <div className="item"><b>{o.t}</b></div>
              <ul className="list">
                {SLOTS.filter(([k]) => o[k]).map(([k, label]) => (
                  // With no outer layer, the mid layer IS the outer layer
                  <li key={k}><b>{k === "mid" && !o.outer ? "Outer" : label}:</b> {o[k]}</li>
                ))}
              </ul>
            </div>
            {later && (
              <div className="period">
                <div className="item"><b>{later.head}</b></div>
                <ul className="list">{later.lines.map(([k, v], j) => <li key={j}><b>{k}:</b> {v}</li>)}</ul>
              </div>
            )}
            {tips.length > 0 && <div className="rule" />}
            {tips.map((s, i) => <div className="item" key={i}>{s}</div>)}
          </div>
        );
      })()}
      <div className="foot">{t}</div>
      {panel}
    </div>
  );
};
