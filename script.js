/* ============================================================
   Astra Weather — real-time dashboard
   Data: Open-Meteo (forecast + air-quality + geocoding) — no API key.
   ============================================================ */
"use strict";

/* ---------------- State ---------------- */
const State = {
  lat: null,
  lon: null,
  name: "",
  country: "",
  tz: "auto",
  units: localStorage.getItem("astra-units") || "c", // 'c' | 'f'
  theme: localStorage.getItem("astra-theme") || "dark",
  data: null,        // forecast payload
  air: null,         // air quality payload
  hourBase: 0,       // index in hourly arrays where "now" starts
  selectedHour: 0,
  charts: { temp: null, rain: null },
  map: null,
  marker: null,
  refreshTimer: null,
};

/* ---------------- DOM helpers ---------------- */
const $ = (id) => document.getElementById(id);
const el = (sel) => document.querySelector(sel);
const fmt = (n, d = 0) => (n === null || n === undefined || Number.isNaN(n) ? "—" : Number(n).toFixed(d));

/* ---------------- Units ---------------- */
function toF(c) { return c * 9 / 5 + 32; }
function tEmp(c) { return State.units === "f" ? Math.round(toF(c)) : Math.round(c); }
function tempUnitSym() { return State.units === "f" ? "°F" : "°C"; }

/* ---------------- WMO weather code map ---------------- */
const WMO = {
  0:  { t: "Clear Sky",        g: "clear",   emoji: "☀️" },
  1:  { t: "Mainly Clear",     g: "clear",   emoji: "🌤️" },
  2:  { t: "Partly Cloudy",    g: "cloud",   emoji: "⛅" },
  3:  { t: "Overcast",         g: "cloud",   emoji: "☁️" },
  45: { t: "Fog",              g: "fog",     emoji: "🌫️" },
  48: { t: "Rime Fog",         g: "fog",     emoji: "🌫️" },
  51: { t: "Light Drizzle",    g: "rain",    emoji: "🌦️" },
  53: { t: "Drizzle",          g: "rain",    emoji: "🌦️" },
  55: { t: "Dense Drizzle",    g: "rain",    emoji: "🌧️" },
  56: { t: "Freezing Drizzle", g: "rain",    emoji: "🌧️" },
  57: { t: "Freezing Drizzle", g: "rain",    emoji: "🌧️" },
  61: { t: "Light Rain",       g: "rain",    emoji: "🌦️" },
  63: { t: "Rain",             g: "rain",    emoji: "🌧️" },
  65: { t: "Heavy Rain",       g: "rain",    emoji: "🌧️" },
  66: { t: "Freezing Rain",    g: "rain",    emoji: "🌧️" },
  67: { t: "Freezing Rain",    g: "rain",    emoji: "🌧️" },
  71: { t: "Light Snow",       g: "snow",    emoji: "🌨️" },
  73: { t: "Snow",             g: "snow",    emoji: "❄️" },
  75: { t: "Heavy Snow",       g: "snow",    emoji: "❄️" },
  77: { t: "Snow Grains",      g: "snow",    emoji: "🌨️" },
  80: { t: "Rain Showers",     g: "rain",    emoji: "🌦️" },
  81: { t: "Rain Showers",     g: "rain",    emoji: "🌧️" },
  82: { t: "Violent Showers",  g: "rain",    emoji: "⛈️" },
  85: { t: "Snow Showers",     g: "snow",    emoji: "🌨️" },
  86: { t: "Snow Showers",     g: "snow",    emoji: "❄️" },
  95: { t: "Thunderstorm",     g: "storm",   emoji: "⛈️" },
  96: { t: "Thunder + Hail",   g: "storm",   emoji: "⛈️" },
  99: { t: "Thunder + Hail",   g: "storm",   emoji: "⛈️" },
};
function wmo(code) { return WMO[code] || { t: "Unknown", g: "cloud", emoji: "🌡️" }; }
function emojiFor(code, isDay = true) {
  const w = wmo(code);
  if (!isDay && (code === 0 || code === 1)) return "🌙";
  if (!isDay && code === 2) return "☁️";
  return w.emoji;
}

/* Animated SVG hero icon per group */
function heroSvg(group, isDay) {
  const sun = `<circle class="float" cx="32" cy="32" r="13" fill="url(#sg)"/>`;
  const moon = `<path class="float" d="M44 34a16 16 0 1 1-14-21 12.5 12.5 0 0 0 14 21Z" fill="url(#mg)"/>`;
  const rays = `<g class="spin-soft" style="transform-origin:32px 32px">${
    Array.from({length:8}).map((_,i)=>{const a=i*45*Math.PI/180;const x1=32+18*Math.cos(a),y1=32+18*Math.sin(a),x2=32+24*Math.cos(a),y2=32+24*Math.sin(a);return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#ffd27a" stroke-width="3" stroke-linecap="round"/>`}).join("")
  }</g>`;
  const cloud = `<path class="float" d="M20 44a10 10 0 0 1 1-20 13 13 0 0 1 24 4 8 8 0 0 1-2 16Z" fill="url(#cg)"/>`;
  const rain = `<g>${[24,33,42].map((x,i)=>`<line class="pulse" style="animation-delay:${i*0.2}s" x1="${x}" y1="46" x2="${x-3}" y2="54" stroke="#6fd0ff" stroke-width="3" stroke-linecap="round"/>`).join("")}</g>`;
  const snow = `<g>${[24,33,42].map((x,i)=>`<text class="pulse" style="animation-delay:${i*0.25}s" x="${x-3}" y="56" fill="#cfe3ff" font-size="10">❄</text>`).join("")}</g>`;
  const bolt = `<path class="pulse" d="M33 44l-6 8h5l-3 8 9-12h-5l4-4Z" fill="#ffd27a"/>`;
  const fog = `<g>${[40,46,52].map((y,i)=>`<line class="pulse" style="animation-delay:${i*0.2}s" x1="16" y1="${y}" x2="48" y2="${y}" stroke="#b9c6ee" stroke-width="3" stroke-linecap="round"/>`).join("")}</g>`;

  const defs = `<defs>
    <radialGradient id="sg"><stop offset="0" stop-color="#fff2c4"/><stop offset="1" stop-color="#ffb061"/></radialGradient>
    <radialGradient id="mg"><stop offset="0" stop-color="#f4f6ff"/><stop offset="1" stop-color="#c7cdf0"/></radialGradient>
    <linearGradient id="cg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dde6ff"/><stop offset="1" stop-color="#9fb2e6"/></linearGradient>
  </defs>`;

  let body = "";
  switch (group) {
    case "clear": body = isDay ? rays + sun : moon; break;
    case "cloud": body = (isDay ? rays + sun : moon) + cloud; break;
    case "rain":  body = cloud + rain; break;
    case "snow":  body = cloud + snow; break;
    case "storm": body = cloud + bolt; break;
    case "fog":   body = (isDay ? sun : moon) + fog; break;
    default:      body = cloud;
  }
  return `<svg viewBox="0 0 64 64" width="78" height="78">${defs}${body}</svg>`;
}

/* ---------------- Toast / loader ---------------- */
let toastTimer;
function toast(msg) {
  const t = $("toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 3200);
}
function showLoader(on) { $("loader").classList.toggle("hide", !on); }

/* ---------------- Particles (starfield) ---------------- */
function initParticles() {
  const c = $("particles"); const ctx = c.getContext("2d");
  let stars = [], w, h, raf;
  function resize() {
    w = c.width = window.innerWidth; h = c.height = window.innerHeight;
    const count = Math.min(140, Math.floor((w * h) / 12000));
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      r: Math.random() * 1.6 + 0.3, vy: Math.random() * 0.18 + 0.03,
      tw: Math.random() * Math.PI * 2, sp: Math.random() * 0.04 + 0.01,
    }));
  }
  function draw() {
    ctx.clearRect(0, 0, w, h);
    for (const s of stars) {
      s.tw += s.sp; s.y += s.vy; if (s.y > h) { s.y = -2; s.x = Math.random() * w; }
      const a = 0.4 + Math.sin(s.tw) * 0.45;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(190,210,255,${a})`; ctx.fill();
    }
    raf = requestAnimationFrame(draw);
  }
  resize(); draw();
  window.addEventListener("resize", resize);
}

/* ---------------- Weather FX (rain/snow overlay) ---------------- */
function setWeatherFx(group) {
  const fx = $("weatherFx"); fx.innerHTML = "";
  if (group === "rain" || group === "storm") {
    for (let i = 0; i < 60; i++) {
      const d = document.createElement("span"); d.className = "drop";
      d.style.left = Math.random() * 100 + "vw";
      d.style.animationDuration = (0.5 + Math.random() * 0.6) + "s";
      d.style.animationDelay = (Math.random() * 2) + "s";
      d.style.opacity = 0.3 + Math.random() * 0.5;
      fx.appendChild(d);
    }
  } else if (group === "snow") {
    for (let i = 0; i < 45; i++) {
      const s = document.createElement("span"); s.className = "snow";
      s.textContent = "❄"; s.style.left = Math.random() * 100 + "vw";
      s.style.fontSize = (8 + Math.random() * 12) + "px";
      s.style.animationDuration = (5 + Math.random() * 6) + "s";
      s.style.animationDelay = (Math.random() * 5) + "s";
      s.style.opacity = 0.3 + Math.random() * 0.5;
      fx.appendChild(s);
    }
  }
}

/* Dynamic background tint by condition */
function setDynamicBg(group, isDay) {
  const g = $("bgGradient");
  const map = {
    clear: isDay ? ["#1b3a6b", "#0a1430"] : ["#0a0f24", "#04060f"],
    cloud: ["#1a2540", "#070b18"],
    rain:  ["#172238", "#05080f"],
    snow:  ["#27324f", "#0a1020"],
    storm: ["#1a1530", "#05030c"],
    fog:   ["#222a40", "#0a0e18"],
  };
  const [a, b] = map[group] || map.cloud;
  g.style.setProperty("--bg-1", a);
  g.style.setProperty("--bg-0", b);
}

/* ---------------- Geocoding / search ---------------- */
let searchAbort;
async function searchCities(q) {
  if (searchAbort) searchAbort.abort();
  searchAbort = new AbortController();
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`;
  const r = await fetch(url, { signal: searchAbort.signal });
  const j = await r.json();
  return j.results || [];
}

function renderSuggestions(list) {
  const ul = $("suggestions");
  if (!list.length) { ul.classList.remove("open"); ul.innerHTML = ""; return; }
  ul.innerHTML = list.map((c, i) => {
    const sub = [c.admin1, c.country].filter(Boolean).join(", ");
    return `<li role="option" data-i="${i}"><span>${c.name}</span><span class="sub">${sub}</span></li>`;
  }).join("");
  ul.classList.add("open");
  Array.from(ul.children).forEach((li, i) => {
    li.addEventListener("click", () => {
      const c = list[i];
      ul.classList.remove("open");
      $("searchInput").value = "";
      loadLocation(c.latitude, c.longitude, c.name, c.country, c.timezone);
    });
  });
}

/* ---------------- Astronomy: moon phase ---------------- */
function moonPhase(date = new Date()) {
  // days since known new moon 2000-01-06 18:14 UTC
  const synodic = 29.53058867;
  const ref = Date.UTC(2000, 0, 6, 18, 14) / 86400000;
  const now = date.getTime() / 86400000;
  let age = ((now - ref) % synodic + synodic) % synodic;
  const frac = age / synodic;
  const illum = Math.round((1 - Math.cos(2 * Math.PI * frac)) / 2 * 100);
  let name;
  if (age < 1.85) name = "New Moon";
  else if (age < 5.54) name = "Waxing Crescent";
  else if (age < 9.23) name = "First Quarter";
  else if (age < 12.91) name = "Waxing Gibbous";
  else if (age < 16.61) name = "Full Moon";
  else if (age < 20.30) name = "Waning Gibbous";
  else if (age < 23.99) name = "Last Quarter";
  else if (age < 27.68) name = "Waning Crescent";
  else name = "New Moon";
  return { name, illum, frac, waxing: frac < 0.5 };
}

function renderMoon() {
  const m = moonPhase();
  $("moonPhase").textContent = m.name;
  $("moonIllum").textContent = `Illumination ${m.illum}%`;
  // shadow offset: 0 frac = new (full shadow), 0.5 = full (no shadow)
  const shadow = $("moonShadow");
  const offset = Math.cos(2 * Math.PI * m.frac); // 1 at new, -1 at full
  shadow.style.transform = `translateX(${offset * 80}%)`;
  shadow.style.opacity = Math.abs(offset) < 0.05 ? 0 : 1;
}

/* Golden / blue hour from sunrise & sunset */
function fmtTime(d) {
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
function renderGoldenBlue(sunriseISO, sunsetISO) {
  const sr = new Date(sunriseISO), ss = new Date(sunsetISO);
  const min = (d, m) => new Date(d.getTime() + m * 60000);
  // Morning golden hour ~ sunrise to +60m; blue hour ~ sunrise -40m to sunrise
  // Evening golden hour ~ sunset -60m to sunset; blue hour ~ sunset to +40m
  $("goldenHour").textContent =
    `AM ${fmtTime(sr)}–${fmtTime(min(sr, 60))}  ·  PM ${fmtTime(min(ss, -60))}–${fmtTime(ss)}`;
  $("blueHour").textContent =
    `AM ${fmtTime(min(sr, -40))}–${fmtTime(sr)}  ·  PM ${fmtTime(ss)}–${fmtTime(min(ss, 40))}`;
}

/* ---------------- Descriptors ---------------- */
function uvDesc(u) { return u < 3 ? "Low" : u < 6 ? "Moderate" : u < 8 ? "High" : u < 11 ? "Very High" : "Extreme"; }
function aqiDesc(a) {
  if (a == null) return "—";
  return a <= 50 ? "Good" : a <= 100 ? "Moderate" : a <= 150 ? "Unhealthy (Sensitive)" : a <= 200 ? "Unhealthy" : a <= 300 ? "Very Unhealthy" : "Hazardous";
}
function visDesc(km) { return km >= 20 ? "Crystal clear" : km >= 10 ? "Clear" : km >= 4 ? "Moderate" : km >= 1 ? "Hazy" : "Very poor"; }
function windDirName(deg) {
  const dirs = ["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"];
  return dirs[Math.round(deg / 22.5) % 16];
}
function pressureDesc(p) { return p < 1009 ? "Low — unsettled" : p > 1022 ? "High — stable" : "Normal"; }
function feelsDesc(feels, actual) {
  const d = feels - actual;
  if (d <= -3) return "Colder than actual";
  if (d >= 3) return "Warmer than actual";
  return "Close to actual";
}

/* ---------------- Fetch ---------------- */
async function fetchWeather(lat, lon, tz) {
  const base = "https://api.open-meteo.com/v1/forecast";
  const params = new URLSearchParams({
    latitude: lat, longitude: lon, timezone: tz || "auto",
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,surface_pressure,wind_speed_10m,wind_direction_10m,visibility,uv_index,dew_point_2m",
    hourly: "temperature_2m,precipitation_probability,weather_code,is_day,apparent_temperature,relative_humidity_2m,wind_speed_10m",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max,wind_speed_10m_max",
    wind_speed_unit: "kmh", forecast_days: "7",
  });
  const air = "https://air-quality-api.open-meteo.com/v1/air-quality";
  const airParams = new URLSearchParams({ latitude: lat, longitude: lon, timezone: tz || "auto", current: "us_aqi,pm2_5,pm10" });

  const [wRes, aRes] = await Promise.all([
    fetch(`${base}?${params}`),
    fetch(`${air}?${airParams}`).catch(() => null),
  ]);
  if (!wRes.ok) throw new Error("Weather request failed");
  State.data = await wRes.json();
  State.air = aRes && aRes.ok ? await aRes.json() : null;
}

/* ---------------- Render: everything ---------------- */
function renderAll() {
  const d = State.data; if (!d) return;
  const cur = d.current, daily = d.daily, hourly = d.hourly;
  const isDay = cur.is_day === 1;
  const w = wmo(cur.weather_code);

  // find "now" index in hourly
  const nowIdx = Math.max(0, hourly.time.findIndex(t => new Date(t) > new Date()) - 1);
  State.hourBase = nowIdx < 0 ? 0 : nowIdx;

  // ---- Hero ----
  $("cityName").textContent = State.country ? `${State.name}, ${State.country}` : (State.name || "Current Location");
  $("condText").textContent = w.t;
  $("heroIcon").innerHTML = heroSvg(w.g, isDay);
  $("tempNow").textContent = tEmp(cur.temperature_2m);
  $("tempUnit").textContent = tempUnitSym();
  $("feelsHero").textContent = `Feels like ${tEmp(cur.apparent_temperature)}${tempUnitSym()}`;
  $("tempMax").textContent = `↑ ${tEmp(daily.temperature_2m_max[0])}°`;
  $("tempMin").textContent = `↓ ${tEmp(daily.temperature_2m_min[0])}°`;

  setDynamicBg(w.g, isDay);
  setWeatherFx(w.g);
  document.documentElement.setAttribute("data-weather", w.g);

  // hero quick strip (next 6 hours)
  const strip = $("heroStrip"); strip.innerHTML = "";
  for (let i = State.hourBase; i < State.hourBase + 6 && i < hourly.time.length; i++) {
    const dt = new Date(hourly.time[i]);
    const div = document.createElement("div"); div.className = "hchip";
    div.innerHTML = `<span class="t">${dt.toLocaleTimeString([], { hour: "2-digit" })}</span>
      <span class="ic">${emojiFor(hourly.weather_code[i], hourly.is_day[i] === 1)}</span>
      <b>${tEmp(hourly.temperature_2m[i])}°</b>`;
    strip.appendChild(div);
  }

  // ---- Metric cards ----
  $("humidity").textContent = fmt(cur.relative_humidity_2m);
  $("humidityBar").style.width = `${cur.relative_humidity_2m}%`;
  $("dewPoint").textContent = `Dew point ${tEmp(cur.dew_point_2m)}${tempUnitSym()}`;

  const windKmh = cur.wind_speed_10m;
  const windVal = State.units === "f" ? (windKmh * 0.621371) : windKmh;
  $("windSpeed").textContent = fmt(windVal);
  $("windUnit").textContent = State.units === "f" ? "mph" : "km/h";
  $("windNeedle").style.transform = `rotate(${cur.wind_direction_10m}deg)`;
  $("windDirText").textContent = `${windDirName(cur.wind_direction_10m)} · ${cur.wind_direction_10m}°`;

  $("feelsLike").textContent = tEmp(cur.apparent_temperature);
  $("feelsUnit").textContent = tempUnitSym();
  $("feelsDesc").textContent = feelsDesc(cur.apparent_temperature, cur.temperature_2m);

  const visKm = (cur.visibility ?? 0) / 1000;
  $("visibility").textContent = fmt(visKm, visKm < 10 ? 1 : 0);
  $("visDesc").textContent = visDesc(visKm);

  const uv = cur.uv_index ?? daily.uv_index_max[0] ?? 0;
  $("uv").textContent = fmt(uv, 1);
  $("uvBar").style.width = `${Math.min(100, uv / 11 * 100)}%`;
  $("uvDesc").textContent = uvDesc(uv);

  const aqi = State.air?.current?.us_aqi;
  $("aqi").textContent = aqi != null ? Math.round(aqi) : "—";
  $("aqiBar").style.width = `${aqi != null ? Math.min(100, aqi / 300 * 100) : 0}%`;
  $("aqiDesc").textContent = aqiDesc(aqi);

  $("pressure").textContent = fmt(cur.surface_pressure);
  $("pressureDesc").textContent = pressureDesc(cur.surface_pressure);

  const pop = hourly.precipitation_probability?.[State.hourBase] ?? daily.precipitation_probability_max[0] ?? 0;
  $("rainChance").textContent = fmt(pop);
  $("rainBar").style.width = `${pop}%`;
  $("precipDesc").textContent = cur.precipitation > 0 ? `${cur.precipitation} mm now` : "No precipitation";

  // ---- Sun arc ----
  const sr = new Date(daily.sunrise[0]), ss = new Date(daily.sunset[0]);
  $("sunrise").textContent = fmtTime(sr);
  $("sunset").textContent = fmtTime(ss);
  const now = new Date();
  const prog = Math.max(0, Math.min(1, (now - sr) / (ss - sr)));
  const dot = $("sunDot");
  dot.style.left = `${prog * 100}%`;
  dot.style.bottom = `${Math.sin(prog * Math.PI) * 30}px`;

  // ---- Astronomy ----
  renderMoon();
  renderGoldenBlue(daily.sunrise[0], daily.sunset[0]);

  // ---- Timeline ----
  State.selectedHour = State.hourBase;
  buildHourTrack();
  renderTimeline(State.hourBase);
  $("hourSlider").max = String(Math.min(23, hourly.time.length - 1 - State.hourBase));
  $("hourSlider").value = "0";

  // ---- Charts & forecast & map ----
  renderCharts();
  renderForecast();
  renderMap();

  $("dateTime").textContent = now.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" }) + " · " + fmtTime(now);
  $("lastUpdated").textContent = "Updated " + fmtTime(now);
  $("mapCoords").textContent = `${State.lat.toFixed(2)}, ${State.lon.toFixed(2)}`;

  revealCards();
}

/* ---------------- Timeline ---------------- */
function buildHourTrack() {
  const hourly = State.data.hourly;
  const track = $("hourTrack"); track.innerHTML = "";
  const n = Math.min(24, hourly.time.length - State.hourBase);
  for (let i = 0; i < n; i += 3) {
    const dt = new Date(hourly.time[State.hourBase + i]);
    const span = document.createElement("span");
    span.textContent = dt.toLocaleTimeString([], { hour: "2-digit" });
    track.appendChild(span);
  }
}
function renderTimeline(idx) {
  const h = State.data.hourly;
  const dt = new Date(h.time[idx]);
  const ro = $("timelineReadout");
  ro.innerHTML = `
    <span class="ic">${emojiFor(h.weather_code[idx], h.is_day[idx] === 1)}</span>
    <span class="big">${tEmp(h.temperature_2m[idx])}${tempUnitSym()}</span>
    <div class="kv"><span>Condition</span><b>${wmo(h.weather_code[idx]).t}</b></div>
    <div class="kv"><span>Feels</span><b>${tEmp(h.apparent_temperature[idx])}°</b></div>
    <div class="kv"><span>Rain</span><b>${h.precipitation_probability[idx] ?? 0}%</b></div>
    <div class="kv"><span>Humidity</span><b>${h.relative_humidity_2m[idx]}%</b></div>
  `;
  $("timelineLabel").textContent = dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) +
    (idx === State.hourBase ? " · Now" : "");
}

/* ---------------- Charts ---------------- */
function chartTheme() {
  const light = State.theme === "light";
  return {
    grid: light ? "rgba(40,70,150,0.12)" : "rgba(150,175,255,0.10)",
    tick: light ? "#50608f" : "#9aa6d4",
  };
}
function renderCharts() {
  const h = State.data.hourly;
  const start = State.hourBase, end = Math.min(start + 24, h.time.length);
  const labels = [], temps = [], pops = [];
  for (let i = start; i < end; i++) {
    labels.push(new Date(h.time[i]).toLocaleTimeString([], { hour: "2-digit" }));
    temps.push(tEmp(h.temperature_2m[i]));
    pops.push(h.precipitation_probability[i] ?? 0);
  }
  const th = chartTheme();
  Chart.defaults.font.family = "Outfit";
  Chart.defaults.color = th.tick;

  // temperature line
  const tctx = $("tempChart").getContext("2d");
  const grad = tctx.createLinearGradient(0, 0, 0, 220);
  grad.addColorStop(0, "rgba(78,168,255,0.45)");
  grad.addColorStop(1, "rgba(78,168,255,0.02)");
  if (State.charts.temp) State.charts.temp.destroy();
  State.charts.temp = new Chart(tctx, {
    type: "line",
    data: { labels, datasets: [{
      data: temps, borderColor: "#4ea8ff", backgroundColor: grad, fill: true,
      tension: 0.4, borderWidth: 3, pointRadius: 0, pointHoverRadius: 5, pointHoverBackgroundColor: "#fff",
    }] },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${c.parsed.y}${tempUnitSym()}` } } },
      scales: {
        x: { grid: { color: th.grid }, ticks: { maxTicksLimit: 8 } },
        y: { grid: { color: th.grid }, ticks: { callback: (v) => v + "°" } },
      },
    },
  });

  // rain bars
  const rctx = $("rainChart").getContext("2d");
  if (State.charts.rain) State.charts.rain.destroy();
  State.charts.rain = new Chart(rctx, {
    type: "bar",
    data: { labels, datasets: [{
      data: pops, backgroundColor: "rgba(123,107,255,0.55)", hoverBackgroundColor: "#7b6bff",
      borderRadius: 6, borderSkipped: false, barPercentage: 0.8,
    }] },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${c.parsed.y}%` } } },
      scales: {
        x: { grid: { color: th.grid }, ticks: { maxTicksLimit: 8 } },
        y: { grid: { color: th.grid }, min: 0, max: 100, ticks: { callback: (v) => v + "%" } },
      },
    },
  });
}

/* ---------------- 7-day forecast ---------------- */
function renderForecast() {
  const d = State.data.daily;
  const wrap = $("forecast"); wrap.innerHTML = "";
  for (let i = 0; i < d.time.length; i++) {
    const dt = new Date(d.time[i]);
    const dow = i === 0 ? "Today" : dt.toLocaleDateString([], { weekday: "short" });
    const div = document.createElement("div"); div.className = "fc-day reveal";
    div.style.transitionDelay = `${i * 50}ms`;
    div.innerHTML = `
      <div class="dow">${dow}</div>
      <div class="ic">${emojiFor(d.weather_code[i], true)}</div>
      <div class="hi">${tEmp(d.temperature_2m_max[i])}°</div>
      <div class="lo">${tEmp(d.temperature_2m_min[i])}°</div>
      <div class="pop">💧 ${d.precipitation_probability_max[i] ?? 0}%</div>`;
    wrap.appendChild(div);
  }
}

/* ---------------- Map ---------------- */
function renderMap() {
  if (!window.L) return;
  if (!State.map) {
    State.map = L.map("map", { zoomControl: true, attributionControl: false }).setView([State.lat, State.lon], 8);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18 }).addTo(State.map);
  } else {
    State.map.setView([State.lat, State.lon], 8);
  }
  if (State.marker) State.map.removeLayer(State.marker);
  State.marker = L.marker([State.lat, State.lon]).addTo(State.map)
    .bindPopup(`<b>${State.name || "Location"}</b><br>${tEmp(State.data.current.temperature_2m)}${tempUnitSym()} · ${wmo(State.data.current.weather_code).t}`)
    .openPopup();
  setTimeout(() => State.map.invalidateSize(), 200);
}

/* ---------------- Reveal animation ---------------- */
function revealCards() {
  const items = document.querySelectorAll(".reveal");
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { threshold: 0.08 });
  items.forEach((i) => io.observe(i));
}

/* ---------------- Load location flow ---------------- */
async function loadLocation(lat, lon, name, country, tz) {
  try {
    showLoader(true);
    State.lat = lat; State.lon = lon; State.name = name || ""; State.country = country || ""; State.tz = tz || "auto";
    await fetchWeather(lat, lon, tz);
    renderAll();
    localStorage.setItem("astra-last", JSON.stringify({ lat, lon, name, country, tz }));
    scheduleRefresh();
  } catch (e) {
    console.error(e);
    toast("Could not load weather. Please try again.");
  } finally {
    showLoader(false);
  }
}

/* auto refresh every 5 min */
function scheduleRefresh() {
  clearInterval(State.refreshTimer);
  State.refreshTimer = setInterval(async () => {
    try {
      await fetchWeather(State.lat, State.lon, State.tz);
      renderAll();
      document.querySelectorAll(".metric").forEach((m) => { m.classList.remove("flash"); void m.offsetWidth; m.classList.add("flash"); });
      toast("Live data refreshed");
    } catch { /* silent */ }
  }, 5 * 60 * 1000);
}

/* clock tick */
function startClock() {
  setInterval(() => {
    if (!State.data) return;
    const now = new Date();
    $("dateTime").textContent = now.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" }) + " · " + fmtTime(now);
  }, 1000 * 30);
}

/* ---------------- Geolocation ---------------- */
function useGeolocation() {
  if (!navigator.geolocation) { toast("Geolocation not supported"); return; }
  toast("Locating you…");
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const { latitude, longitude } = pos.coords;
      // reverse geocode for a friendly name
      let name = "My Location", country = "";
      try {
        const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?latitude=${latitude}&longitude=${longitude}&count=1&language=en`);
        // reverse not supported by search; fall back silently
      } catch {}
      loadLocation(latitude, longitude, name, country, "auto");
    },
    () => toast("Location permission denied"),
    { enableHighAccuracy: false, timeout: 8000 }
  );
}

/* ---------------- Theme & units ---------------- */
function applyTheme() {
  document.documentElement.setAttribute("data-theme", State.theme);
  localStorage.setItem("astra-theme", State.theme);
}
function toggleTheme() {
  State.theme = State.theme === "dark" ? "light" : "dark";
  applyTheme();
  if (State.data) renderCharts();
}
function applyUnitLabel() { $("unitBtn").textContent = State.units === "f" ? "°F" : "°C"; }
function toggleUnits() {
  State.units = State.units === "c" ? "f" : "c";
  localStorage.setItem("astra-units", State.units);
  applyUnitLabel();
  if (State.data) renderAll();
}

/* ---------------- Wire up events ---------------- */
function bindEvents() {
  // search
  const input = $("searchInput");
  let debounce;
  input.addEventListener("input", () => {
    const q = input.value.trim();
    clearTimeout(debounce);
    if (q.length < 2) { $("suggestions").classList.remove("open"); return; }
    debounce = setTimeout(async () => {
      try { renderSuggestions(await searchCities(q)); } catch { /* ignore abort */ }
    }, 250);
  });
  input.addEventListener("keydown", (e) => {
    const ul = $("suggestions"); const items = Array.from(ul.children);
    let active = ul.querySelector(".active");
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault(); if (!items.length) return;
      let idx = items.indexOf(active);
      idx = e.key === "ArrowDown" ? Math.min(items.length - 1, idx + 1) : Math.max(0, idx - 1);
      items.forEach((i) => i.classList.remove("active")); items[idx].classList.add("active");
    } else if (e.key === "Enter") {
      if (active) active.click();
      else if (items.length) items[0].click();
    } else if (e.key === "Escape") { ul.classList.remove("open"); }
  });
  document.addEventListener("click", (e) => {
    if (!$("searchWrap").contains(e.target)) $("suggestions").classList.remove("open");
  });

  // slider
  $("hourSlider").addEventListener("input", (e) => {
    const idx = State.hourBase + Number(e.target.value);
    renderTimeline(idx);
  });

  $("geoBtn").addEventListener("click", useGeolocation);
  $("themeBtn").addEventListener("click", toggleTheme);
  $("unitBtn").addEventListener("click", toggleUnits);
}

/* ---------------- Init ---------------- */
function init() {
  applyTheme();
  applyUnitLabel();
  initParticles();
  bindEvents();
  startClock();

  const last = localStorage.getItem("astra-last");
  if (last) {
    try { const l = JSON.parse(last); loadLocation(l.lat, l.lon, l.name, l.country, l.tz); return; }
    catch {}
  }
  // default: New Delhi, then attempt geolocation upgrade
  loadLocation(28.6139, 77.2090, "New Delhi", "India", "auto");
}

document.addEventListener("DOMContentLoaded", init);
