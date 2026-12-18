<template>
  <div class="viewport">
    <div class="screen" :style="{ zoom: scale }">
      <header class="topbar">
        <div class="brand">
          <div class="logo mono">XT</div>
          <div class="titles">
            <h1>渝北 · 仙桃数据谷 <span>智慧气象大屏</span></h1>
            <p>XIANTao DATA VALLEY · WEATHER INTELLIGENCE</p>
          </div>
        </div>

        <nav class="locs">
          <button
            v-for="l in locations"
            :key="l.id"
            :class="{ active: l.id === locationId }"
            @click="locationId = l.id"
          >
            {{ l.name }}
            <em>{{ l.sub }}</em>
          </button>
        </nav>

        <div class="tools">
          <div class="clock">
            <strong class="mono">{{ timeText }}</strong>
            <span>{{ dateText }}</span>
          </div>
          <button class="tool" title="切换温度单位" @click="unit = unit === 'C' ? 'F' : 'C'">
            {{ sym }}
          </button>
          <button class="tool" :class="{ spin: loading }" title="刷新数据" @click="load">刷新</button>
          <button class="tool" title="全屏显示" @click="toggleFullscreen">全屏</button>
        </div>
      </header>

      <main class="main">
        <section class="col left">
          <div class="panel stats">
            <div class="panel-title">
              实况细节
              <span class="sub">{{ updatedText }}</span>
            </div>
            <div class="stat-grid">
              <div v-for="s in stats" :key="s.label" class="stat">
                <span>{{ s.label }}</span>
                <b class="mono">{{ s.value }}<i>{{ s.unit }}</i></b>
              </div>
            </div>
            <div class="sun-row">
              <span>日出 <b class="mono">{{ day?.sunrise ?? '—' }}</b></span>
              <span>日落 <b class="mono">{{ day?.sunset ?? '—' }}</b></span>
              <span>紫外线 <b class="mono">{{ day ? Math.round(day.uv) : '—' }}</b></span>
            </div>
          </div>

          <AirQuality class="air-slot" :air="weather?.air" :source="weather?.source" />
          <WindCompass
            class="wind-slot"
            :speed="focus?.wind ?? 0"
            :dir="focus?.windDir ?? 0"
            :max="day?.windMax ?? 0"
          />
        </section>

        <section class="col center">
          <RooftopScene
            v-if="focus && day"
            class="sky-slot"
            :focus="focus"
            :day="day"
            :unit="unit"
            :location="loc"
            :updated="updatedText"
          />

          <div class="panel chart-panel">
            <div class="panel-title">
              逐时预报 · {{ chartDayLabel }}
              <span class="sub">点击曲线选择时刻</span>
            </div>
            <div class="chart-wrap">
              <ForecastChart
                :hours="hours"
                :unit="unit"
                :selected="selectedHour"
                @select="onChartSelect"
              />
            </div>
          </div>

          <TimelineBar v-model="selectedHour" :playing="playing" @toggle="togglePlay" />

          <div class="panel hour-detail">
            <div class="hd-item">
              <span>时刻</span>
              <b class="mono">{{ String(selectedHour).padStart(2, '0') }}:00</b>
            </div>
            <div class="hd-item">
              <span>天气</span>
              <b>{{ focus ? weatherMeta(focus.code).text : '—' }}</b>
            </div>
            <div class="hd-item">
              <span>气温</span>
              <b class="mono">{{ focus ? conv(focus.temp) : '—' }}{{ sym }}</b>
            </div>
            <div class="hd-item">
              <span>体感</span>
              <b class="mono">{{ focus ? conv(focus.feels) : '—' }}{{ sym }}</b>
            </div>
            <div class="hd-item">
              <span>降水</span>
              <b class="mono">{{ focus?.pop ?? '—' }}%</b>
            </div>
            <div class="hd-item">
              <span>湿度</span>
              <b class="mono">{{ focus?.humidity ?? '—' }}%</b>
            </div>
            <div class="hd-item">
              <span>风速</span>
              <b class="mono">{{ focus ? focus.wind.toFixed(1) : '—' }} m/s</b>
            </div>
            <div class="hd-item">
              <span>能见度</span>
              <b class="mono">{{ focus ? focus.visibility.toFixed(1) : '—' }} km</b>
            </div>
          </div>
        </section>

        <section class="col right">
          <WeekForecast
            class="week-slot"
            :days="days"
            :selected="selectedDay"
            :unit="unit"
            @select="onDaySelect"
          />
          <LifeIndex class="life-slot" :items="lifeIndices" />
        </section>
      </main>

      <AlertTicker :messages="alerts" />

      <div v-if="loading" class="loading">
        <div class="ring"></div>
        <p>正在获取 {{ loc.name }} 天气…</p>
      </div>

      <div v-if="weather?.source === 'demo'" class="offline">
        实时接口不可用，当前展示模拟数据
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { fetchWeather, LOCATIONS, weatherMeta, weekdayName } from './data/weather'
import RooftopScene from './components/RooftopScene.vue'
import ForecastChart from './components/ForecastChart.vue'
import WeekForecast from './components/WeekForecast.vue'
import AirQuality from './components/AirQuality.vue'
import WindCompass from './components/WindCompass.vue'
import TimelineBar from './components/TimelineBar.vue'
import LifeIndex from './components/LifeIndex.vue'
import AlertTicker from './components/AlertTicker.vue'

const locations = LOCATIONS
const locationId = ref('xiantao')
const weather = ref(null)
const loading = ref(true)
const unit = ref('C')
const selectedDay = ref(0)
const selectedHour = ref(8)
const playing = ref(false)
const scale = ref(1)
const now = ref(new Date())

let clockTimer = null
let playTimer = null
let refreshTimer = null

const loc = computed(() => locations.find((l) => l.id === locationId.value) || locations[0])
const days = computed(() => weather.value?.daily ?? [])
const day = computed(() => days.value[selectedDay.value] ?? null)
const hours = computed(() => {
  if (!weather.value || !day.value) return []
  return weather.value.hourly.filter((h) => h.date === day.value.date)
})
const focus = computed(() => hours.value[selectedHour.value] ?? null)
const current = computed(() => weather.value?.current ?? null)

const sym = computed(() => (unit.value === 'C' ? '°C' : '°F'))

const shFmt = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

function shParts(d) {
  const out = {}
  for (const p of shFmt.formatToParts(d)) out[p.type] = p.value
  return out
}

const timeText = computed(() => {
  const p = shParts(now.value)
  return `${p.hour}:${p.minute}:${p.second}`
})
const dateText = computed(() => {
  const p = shParts(now.value)
  return `${p.year}年${Number(p.month)}月${Number(p.day)}日 ${p.weekday}`
})

const updatedText = computed(() => {
  if (!weather.value?.fetchedAt) return '—'
  const p = shParts(new Date(weather.value.fetchedAt))
  return `更新 ${p.hour}:${p.minute}`
})

const chartDayLabel = computed(() => {
  if (!day.value) return '加载中'
  return selectedDay.value === 0 ? '今天' : weekdayName(day.value.date)
})

function conv(c) {
  return unit.value === 'C' ? Math.round(c) : Math.round((c * 9) / 5 + 32)
}

const stats = computed(() => [
  { label: '体感温度', value: focus.value ? conv(focus.value.feels) : '—', unit: sym.value },
  { label: '相对湿度', value: focus.value?.humidity ?? '—', unit: '%' },
  { label: '气压', value: current.value?.pressure ? current.value.pressure.toFixed(0) : '—', unit: 'hPa' },
  { label: '能见度', value: focus.value ? focus.value.visibility.toFixed(1) : '—', unit: 'km' },
  { label: '云量', value: focus.value?.cloud ?? '—', unit: '%' },
  { label: '降水量', value: focus.value ? focus.value.precip.toFixed(1) : '—', unit: 'mm' },
])

const lifeIndices = computed(() => {
  const d = day.value
  if (!d) return []
  const aqi = weather.value?.air?.aqi ?? 0
  const clothing =
    d.max >= 28
      ? { value: '短袖', hint: '天气炎热', color: '#38d6ff' }
      : d.max >= 24
        ? { value: '薄长袖', hint: '体感舒适', color: '#3ddc97' }
        : d.max >= 18
          ? { value: '长袖外套', hint: '早晚微凉', color: '#3ddc97' }
          : d.max >= 10
            ? { value: '夹克风衣', hint: '注意保暖', color: '#ffd166' }
            : { value: '棉服', hint: '天气寒冷', color: '#ff9f43' }
  const uv =
    d.uv >= 7
      ? { value: '强', hint: '做好防晒', color: '#ff9f43' }
      : d.uv >= 3
        ? { value: '中等', hint: '适度防晒', color: '#ffd166' }
        : { value: '弱', hint: '无需防护', color: '#3ddc97' }
  const car =
    d.pop < 30
      ? { value: '适宜', hint: '未来少雨', color: '#3ddc97' }
      : { value: '不宜', hint: '有降水', color: '#ff6b6b' }
  const sport =
    aqi > 100
      ? { value: '不宜', hint: '空气一般', color: '#ff6b6b' }
      : d.max >= 10 && d.max <= 26 && d.pop < 40
        ? { value: '适宜', hint: '户外舒适', color: '#3ddc97' }
        : { value: '较适宜', hint: '注意天气', color: '#ffd166' }
  return [
    { label: '穿衣', ...clothing },
    { label: '紫外线', ...uv },
    { label: '洗车', ...car },
    { label: '运动', ...sport },
  ]
})

const alerts = computed(() => {
  const d = day.value
  const msgs = []
  if (!d) {
    msgs.push('天气数据加载中…')
  } else {
    if (d.pop >= 70) msgs.push(`${loc.value.name}今日降水概率 ${d.pop}%，出门请带伞`)
    if (d.windMax >= 10) msgs.push(`日最大风速 ${d.windMax.toFixed(1)} m/s，注意高空坠物`)
    if (d.max - d.min >= 9) msgs.push(`昼夜温差 ${Math.round(d.max - d.min)}℃，早晚注意添衣`)
    if ((weather.value?.air?.aqi ?? 0) > 100) msgs.push('空气质量欠佳，敏感人群减少户外活动')
    if (d.uv >= 7) msgs.push(`紫外线指数 ${Math.round(d.uv)}，外出做好防晒`)
    if (!msgs.length) msgs.push(`${loc.value.name}未来天气平稳，适宜出行`)
  }
  msgs.push('数据来源：Open-Meteo 实时预报')
  return msgs.slice(0, 5)
})

function stopPlay() {
  playing.value = false
  if (playTimer) {
    clearInterval(playTimer)
    playTimer = null
  }
}

function togglePlay() {
  if (playing.value) {
    stopPlay()
    return
  }
  playing.value = true
  playTimer = setInterval(() => {
    selectedHour.value = selectedHour.value >= 23 ? 0 : selectedHour.value + 1
  }, 900)
}

function onDaySelect(i) {
  stopPlay()
  selectedDay.value = i
  selectedHour.value = i === 0 ? current.value?.hour ?? 8 : 12
}

function onChartSelect(i) {
  stopPlay()
  selectedHour.value = i
}

async function load() {
  loading.value = true
  try {
    const data = await fetchWeather(loc.value)
    weather.value = data
    selectedDay.value = 0
    selectedHour.value = Math.min(23, data.current?.hour ?? new Date().getHours())
  } finally {
    loading.value = false
  }
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {})
  } else {
    document.exitFullscreen?.()
  }
}

function fit() {
  scale.value = Math.min(window.innerWidth / 1920, window.innerHeight / 1080)
}

watch(locationId, () => {
  stopPlay()
  load()
})

onMounted(() => {
  fit()
  window.addEventListener('resize', fit)
  load()
  clockTimer = setInterval(() => (now.value = new Date()), 1000)
  refreshTimer = setInterval(load, 10 * 60 * 1000)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', fit)
  if (clockTimer) clearInterval(clockTimer)
  if (refreshTimer) clearInterval(refreshTimer)
  stopPlay()
})
</script>

<style scoped>
.topbar {
  height: 84px;
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 0 26px;
  border-bottom: 1px solid rgba(56, 214, 255, 0.2);
  background: linear-gradient(180deg, rgba(8, 30, 54, 0.96), rgba(4, 14, 26, 0.7));
  position: relative;
}
.topbar::after {
  content: "";
  position: absolute;
  left: 26px;
  right: 26px;
  bottom: -1px;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(56, 214, 255, 0.55), transparent);
}
.brand {
  display: flex;
  align-items: center;
  gap: 14px;
  flex: none;
}
.logo {
  width: 48px;
  height: 48px;
  border: 1px solid rgba(56, 214, 255, 0.6);
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  color: #9fe8ff;
  background: linear-gradient(135deg, rgba(56, 214, 255, 0.2), rgba(43, 124, 255, 0.08));
  box-shadow: 0 0 18px rgba(56, 214, 255, 0.25);
  letter-spacing: 1px;
}
.titles h1 {
  margin: 0;
  font-size: 22px;
  font-weight: 600;
  letter-spacing: 2px;
  color: #eaf7ff;
}
.titles h1 span {
  margin-left: 8px;
  font-size: 13px;
  font-weight: 400;
  letter-spacing: 3px;
  color: var(--cyan);
}
.titles p {
  margin: 3px 0 0;
  font-size: 9px;
  letter-spacing: 2.4px;
  color: rgba(127, 163, 196, 0.8);
}
.locs {
  display: flex;
  gap: 8px;
  margin-left: 16px;
}
.locs button {
  padding: 7px 16px;
  border: 1px solid rgba(56, 214, 255, 0.2);
  border-radius: 4px;
  background: rgba(10, 34, 60, 0.5);
  color: #9fc6e6;
  font-size: 14px;
  font-family: inherit;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1.25;
  transition: all 0.2s;
}
.locs button em {
  font-style: normal;
  font-size: 9px;
  color: rgba(127, 163, 196, 0.75);
  letter-spacing: 1px;
}
.locs button:hover {
  border-color: rgba(56, 214, 255, 0.45);
}
.locs button.active {
  color: #eaf9ff;
  border-color: rgba(56, 214, 255, 0.75);
  background: linear-gradient(180deg, rgba(56, 214, 255, 0.22), rgba(43, 124, 255, 0.08));
  box-shadow: 0 0 16px rgba(56, 214, 255, 0.25);
}
.tools {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
}
.clock {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  margin-right: 8px;
}
.clock strong {
  font-size: 22px;
  color: #eaf9ff;
  letter-spacing: 1px;
}
.clock span {
  font-size: 10px;
  color: var(--muted);
}
.tool {
  height: 32px;
  padding: 0 12px;
  border: 1px solid rgba(56, 214, 255, 0.25);
  border-radius: 4px;
  background: rgba(10, 34, 60, 0.55);
  color: #bfe3ff;
  font-size: 12px;
  font-family: inherit;
  cursor: pointer;
  transition: all 0.2s;
}
.tool:hover {
  border-color: rgba(56, 214, 255, 0.6);
  background: rgba(56, 214, 255, 0.12);
}
.tool.spin {
  animation: blink 0.9s ease-in-out infinite;
}

.main {
  height: calc(100% - 84px - 38px);
  display: grid;
  grid-template-columns: 440px 1fr 440px;
  gap: 16px;
  padding: 14px 24px 10px;
}
.col {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-height: 0;
  height: 100%;
}
.stats {
  height: 246px;
  flex: none;
}
.stat-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  padding: 10px 14px 6px;
}
.stat {
  background: rgba(12, 40, 70, 0.4);
  border: 1px solid rgba(56, 214, 255, 0.1);
  border-radius: 5px;
  padding: 8px 10px;
}
.stat span {
  display: block;
  font-size: 11px;
  color: var(--muted);
  margin-bottom: 3px;
}
.stat b {
  font-size: 20px;
  color: #eaf7ff;
  font-weight: 500;
}
.stat i {
  margin-left: 3px;
  font-style: normal;
  font-size: 10px;
  color: rgba(127, 163, 196, 0.85);
}
.sun-row {
  display: flex;
  justify-content: space-between;
  margin: 6px 14px 0;
  padding-top: 8px;
  border-top: 1px solid rgba(56, 214, 255, 0.12);
  font-size: 11px;
  color: var(--muted);
}
.sun-row b {
  color: #d9ecff;
  font-size: 13px;
  margin-left: 4px;
}
.air-slot {
  height: 300px;
  flex: none;
}
.wind-slot {
  flex: 1;
  min-height: 0;
}
.sky-slot {
  height: 340px;
  flex: none;
}
.chart-panel {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.chart-wrap {
  flex: 1;
  min-height: 0;
  padding: 0 6px 4px;
}
.timeline {
  height: 78px;
  flex: none;
}
.hour-detail {
  height: 78px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 22px;
}
.hd-item {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.hd-item span {
  font-size: 10px;
  color: var(--muted);
  letter-spacing: 1px;
}
.hd-item b {
  font-size: 16px;
  color: #e2f4ff;
  font-weight: 500;
}
.week-slot {
  height: 588px;
  flex: none;
}
.life-slot {
  flex: 1;
  min-height: 0;
}
.loading {
  position: absolute;
  inset: 0;
  z-index: 60;
  background: rgba(3, 8, 17, 0.86);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
}
.loading .ring {
  width: 54px;
  height: 54px;
  border-radius: 50%;
  border: 3px solid rgba(56, 214, 255, 0.18);
  border-top-color: var(--cyan);
  animation: spin 0.9s linear infinite;
}
.loading p {
  margin: 0;
  font-size: 14px;
  letter-spacing: 2px;
  color: #9fd4f2;
}
.offline {
  position: absolute;
  top: 94px;
  right: 26px;
  z-index: 5;
  padding: 4px 10px;
  border: 1px solid rgba(255, 180, 84, 0.55);
  background: rgba(255, 180, 84, 0.14);
  border-radius: 3px;
  font-size: 11px;
  color: #ffcf8a;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes blink {
  50% {
    opacity: 0.45;
  }
}
</style>
