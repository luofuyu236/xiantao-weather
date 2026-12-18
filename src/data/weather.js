/**
 * weather.js —— 天气数据层
 *
 * 实时数据来自 Open-Meteo（无需 API Key，支持 CORS）；
 * 网络不可用时回退到确定性模拟数据，保证大屏离线也能完整演示。
 */

export const LOCATIONS = [
  { id: 'xiantao', name: '仙桃数据谷', sub: '渝北区', lat: 29.7443, lon: 106.5672 },
  { id: 'yubei', name: '渝北区', sub: '重庆市', lat: 29.721, lon: 106.631 },
  { id: 'chongqing', name: '重庆市', sub: '渝中区', lat: 29.563, lon: 106.551 },
]

const WMO = {
  0: ['晴', 'sun', 'sunny'],
  1: ['晴间多云', 'partly', 'sunny'],
  2: ['多云', 'partly', 'cloudy'],
  3: ['阴', 'cloud', 'cloudy'],
  45: ['雾', 'fog', 'fog'],
  48: ['雾凇', 'fog', 'fog'],
  51: ['小毛毛雨', 'drizzle', 'rainy'],
  53: ['毛毛雨', 'drizzle', 'rainy'],
  55: ['大毛毛雨', 'drizzle', 'rainy'],
  56: ['冻毛毛雨', 'drizzle', 'rainy'],
  57: ['强冻毛毛雨', 'drizzle', 'rainy'],
  61: ['小雨', 'rain', 'rainy'],
  63: ['中雨', 'rain', 'rainy'],
  65: ['大雨', 'heavy-rain', 'rainy'],
  66: ['冻雨', 'rain', 'rainy'],
  67: ['强冻雨', 'heavy-rain', 'rainy'],
  71: ['小雪', 'snow', 'snowy'],
  73: ['中雪', 'snow', 'snowy'],
  75: ['大雪', 'snow', 'snowy'],
  77: ['雪粒', 'snow', 'snowy'],
  80: ['阵雨', 'rain', 'rainy'],
  81: ['强阵雨', 'heavy-rain', 'rainy'],
  82: ['暴雨', 'heavy-rain', 'rainy'],
  85: ['阵雪', 'snow', 'snowy'],
  86: ['强阵雪', 'snow', 'snowy'],
  95: ['雷阵雨', 'thunder', 'storm'],
  96: ['雷阵雨伴冰雹', 'thunder', 'storm'],
  99: ['强雷暴伴冰雹', 'thunder', 'storm'],
}

export function weatherMeta(code) {
  const m = WMO[code] || ['未知', 'cloud', 'cloudy']
  return { text: m[0], icon: m[1], tone: m[2] }
}

const WIND_NAMES = ['北', '东北', '东', '东南', '南', '西南', '西', '西北']

export function windName(deg) {
  if (!Number.isFinite(deg)) return '—'
  return WIND_NAMES[Math.round(((deg % 360) / 45)) % 8]
}

export function weekdayName(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`)
  return '周' + '日一二三四五六'[d.getDay()]
}

export function mmdd(dateStr) {
  return dateStr.slice(5).replace('-', '/')
}

function pad(n) {
  return String(n).padStart(2, '0')
}

function mulberry32(a) {
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

async function getJson(url, timeout = 7000) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeout)
  try {
    const res = await fetch(url, { signal: ctrl.signal })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}

function buildUrl(loc) {
  const params = new URLSearchParams({
    latitude: loc.lat,
    longitude: loc.lon,
    current:
      'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m',
    hourly:
      'temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,relative_humidity_2m,wind_speed_10m,wind_direction_10m,visibility,cloud_cover',
    daily:
      'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,wind_speed_10m_max,uv_index_max',
    timezone: 'Asia/Shanghai',
    forecast_days: 7,
  })
  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`
}

function buildAirUrl(loc) {
  const params = new URLSearchParams({
    latitude: loc.lat,
    longitude: loc.lon,
    current: 'pm2_5,pm10,us_aqi',
    timezone: 'Asia/Shanghai',
  })
  return `https://air-quality-api.open-meteo.com/v1/air-quality?${params.toString()}`
}

function normalizeLive(fc, airJson) {
  const h = fc.hourly
  const d = fc.daily
  const c = fc.current

  const hourly = h.time.map((t, i) => ({
    time: t,
    date: t.slice(0, 10),
    hour: Number(t.slice(11, 13)),
    temp: h.temperature_2m[i],
    feels: h.apparent_temperature[i],
    pop: h.precipitation_probability?.[i] ?? 0,
    precip: h.precipitation?.[i] ?? 0,
    code: h.weather_code[i],
    humidity: h.relative_humidity_2m[i],
    wind: h.wind_speed_10m[i],
    windDir: h.wind_direction_10m?.[i] ?? 0,
    visibility: (h.visibility?.[i] ?? 10000) / 1000,
    cloud: h.cloud_cover?.[i] ?? 0,
  }))

  const daily = d.time.map((date, i) => ({
    date,
    code: d.weather_code[i],
    max: d.temperature_2m_max[i],
    min: d.temperature_2m_min[i],
    pop: d.precipitation_probability_max?.[i] ?? 0,
    sunrise: (d.sunrise?.[i] || '').slice(11, 16) || '—',
    sunset: (d.sunset?.[i] || '').slice(11, 16) || '—',
    windMax: d.wind_speed_10m_max?.[i] ?? 0,
    uv: d.uv_index_max?.[i] ?? 0,
  }))

  const air = airJson?.current
    ? {
        aqi: airJson.current.us_aqi ?? null,
        pm25: airJson.current.pm2_5 ?? null,
        pm10: airJson.current.pm10 ?? null,
      }
    : { aqi: null, pm25: null, pm10: null }

  return {
    current: {
      time: c.time,
      hour: Number(c.time.slice(11, 13)),
      temp: c.temperature_2m,
      feels: c.apparent_temperature,
      humidity: c.relative_humidity_2m,
      wind: c.wind_speed_10m,
      windDir: c.wind_direction_10m,
      pressure: c.pressure_msl,
      cloud: c.cloud_cover,
      precip: c.precipitation,
      code: c.weather_code,
      isDay: c.is_day === 1,
    },
    hourly,
    daily,
    air,
    source: 'live',
    fetchedAt: Date.now(),
  }
}

function fallback(loc) {
  let seed = 0
  for (const ch of loc.id) seed = (seed + ch.charCodeAt(0) * 977) | 0
  const rnd = mulberry32(seed)
  const now = new Date()
  const sh = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false,
  }).formatToParts(now).reduce((acc, p) => ((acc[p.type] = p.value), acc), {})
  const start = new Date(Number(sh.year), Number(sh.month) - 1, Number(sh.day))
  const hourNow = Number(sh.hour)
  const hourly = []
  const daily = []

  for (let d = 0; d < 7; d++) {
    const dayDate = new Date(start)
    dayDate.setDate(start.getDate() + d)
    const dateStr = `${dayDate.getFullYear()}-${pad(dayDate.getMonth() + 1)}-${pad(dayDate.getDate())}`
    const r = rnd()
    const code = r < 0.18 ? 0 : r < 0.42 ? 2 : r < 0.68 ? 3 : r < 0.86 ? 61 : r < 0.95 ? 80 : 45
    const drift = (rnd() - 0.5) * 4
    let max = -99
    let min = 99
    let windMax = 0
    for (let h = 0; h < 24; h++) {
      const curve = Math.sin(((h - 9) / 24) * Math.PI * 2)
      const temp = 12 + drift + 4.5 * curve + (rnd() - 0.5) * 1.2
      const pop = code >= 61 ? 55 + Math.round(rnd() * 35) : code === 3 ? 10 + Math.round(rnd() * 25) : Math.round(rnd() * 10)
      const wind = 1.2 + rnd() * 2.8
      max = Math.max(max, temp)
      min = Math.min(min, temp)
      windMax = Math.max(windMax, wind)
      hourly.push({
        time: `${dateStr}T${pad(h)}:00`,
        date: dateStr,
        hour: h,
        temp,
        feels: temp - (0.8 + rnd() * 0.6),
        pop,
        precip: pop > 60 ? Number((rnd() * 2.4).toFixed(1)) : 0,
        code,
        humidity: Math.round(code >= 61 ? 78 + rnd() * 15 : 58 + rnd() * 20),
        wind,
        windDir: Math.round(rnd() * 360),
        visibility: code >= 61 ? 6 + rnd() * 4 : 12 + rnd() * 8,
        cloud: code >= 61 ? 85 : code === 3 ? 70 : 35,
      })
    }
    daily.push({
      date: dateStr,
      code,
      max,
      min,
      pop: code >= 61 ? 70 : code === 3 ? 25 : 8,
      sunrise: '07:32',
      sunset: '17:58',
      windMax,
      uv: code <= 2 ? 4 : 2,
    })
  }

  const today = daily[0].date
  const cur = hourly.find((x) => x.date === today && x.hour === hourNow) || hourly[hourNow]

  return {
    current: {
      time: cur.time,
      hour: hourNow,
      temp: cur.temp,
      feels: cur.feels,
      humidity: cur.humidity,
      wind: cur.wind,
      windDir: cur.windDir,
      pressure: 1016,
      cloud: cur.cloud,
      precip: cur.precip,
      code: cur.code,
      isDay: hourNow >= 7 && hourNow <= 18,
    },
    hourly,
    daily,
    air: {
      aqi: 45 + Math.round(rnd() * 40),
      pm25: 26 + Math.round(rnd() * 20),
      pm10: 42 + Math.round(rnd() * 26),
    },
    source: 'demo',
    fetchedAt: Date.now(),
  }
}

export async function fetchWeather(loc) {
  try {
    const [fc, airJson] = await Promise.all([
      getJson(buildUrl(loc)),
      getJson(buildAirUrl(loc)).catch(() => null),
    ])
    return normalizeLive(fc, airJson)
  } catch (e) {
    console.warn('[weather] 实时接口不可用，使用模拟数据：', e.message)
    return fallback(loc)
  }
}
