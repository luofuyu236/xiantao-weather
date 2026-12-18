<template>
  <div class="panel air">
    <div class="panel-title">
      空气质量
      <span class="sub">{{ source === 'live' ? '实时监测' : '模拟数据' }}</span>
    </div>
    <div class="air-body">
      <div class="ring" :style="{ background: ringBg }">
        <div class="ring-inner">
          <b class="mono">{{ aqi ?? '--' }}</b>
          <span>AQI</span>
        </div>
      </div>
      <div class="air-info">
        <div class="level" :style="{ color }">{{ level }}</div>
        <div class="metric">
          <span>PM2.5</span>
          <b class="mono">{{ pm25 ?? '--' }}</b>
          <i>μg/m³</i>
        </div>
        <div class="metric">
          <span>PM10</span>
          <b class="mono">{{ pm10 ?? '--' }}</b>
          <i>μg/m³</i>
        </div>
        <div class="tip">首要污染物：{{ pollutant }}</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  air: { type: Object, default: null },
  source: { type: String, default: 'live' },
})

const aqi = computed(() => (props.air?.aqi == null ? null : Math.round(props.air.aqi)))
const pm25 = computed(() => (props.air?.pm25 == null ? null : Math.round(props.air.pm25)))
const pm10 = computed(() => (props.air?.pm10 == null ? null : Math.round(props.air.pm10)))

const level = computed(() => {
  const v = aqi.value
  if (v == null) return '暂无数据'
  if (v <= 50) return '优'
  if (v <= 100) return '良'
  if (v <= 150) return '轻度污染'
  if (v <= 200) return '中度污染'
  return '重度污染'
})

const color = computed(() => {
  const v = aqi.value
  if (v == null) return '#7fa3c4'
  if (v <= 50) return '#3ddc97'
  if (v <= 100) return '#ffd166'
  if (v <= 150) return '#ff9f43'
  if (v <= 200) return '#ff6b6b'
  return '#a78bfa'
})

const percent = computed(() => (aqi.value == null ? 0 : Math.min(100, (aqi.value / 300) * 100)))
const ringBg = computed(
  () =>
    `conic-gradient(${color.value} 0 ${percent.value}%, rgba(120, 180, 230, 0.12) ${percent.value}% 100%)`
)

const pollutant = computed(() => {
  if (pm25.value == null) return '—'
  return pm25.value >= pm10.value ? 'PM2.5' : 'PM10'
})
</script>

<style scoped>
.air {
  height: 100%;
  display: flex;
  flex-direction: column;
}
.air-body {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 10px 18px 14px;
}
.ring {
  width: 138px;
  height: 138px;
  border-radius: 50%;
  padding: 10px;
  box-shadow: 0 0 26px rgba(56, 214, 255, 0.12);
  transition: background 0.4s;
}
.ring-inner {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: radial-gradient(circle at 50% 40%, #0a2138, #04101e 70%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
}
.ring-inner b {
  font-size: 40px;
  color: #fff;
  line-height: 1;
}
.ring-inner span {
  font-size: 11px;
  color: var(--muted);
  letter-spacing: 2px;
}
.air-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.level {
  font-size: 21px;
  font-weight: 600;
  letter-spacing: 1px;
}
.metric {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 13px;
  color: var(--muted);
}
.metric b {
  font-size: 18px;
  color: #e2f4ff;
}
.metric i {
  font-style: normal;
  font-size: 10px;
  color: rgba(127, 163, 196, 0.8);
}
.tip {
  margin-top: 2px;
  font-size: 11px;
  color: rgba(127, 163, 196, 0.85);
}
</style>
