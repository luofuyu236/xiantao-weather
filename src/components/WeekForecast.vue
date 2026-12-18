<template>
  <div class="panel week">
    <div class="panel-title">
      7 天预报
      <span class="sub">点击某天查看逐时</span>
    </div>
    <div class="week-body">
      <button
        v-for="(d, i) in days"
        :key="d.date"
        class="row"
        :class="{ active: i === selected }"
        @click="$emit('select', i)"
      >
        <div class="date">
          <b>{{ dayLabel(d.date, i) }}</b>
          <span>{{ mmdd(d.date) }}</span>
        </div>
        <WeatherIcon :type="meta(d.code).icon" :size="40" />
        <div class="desc">{{ meta(d.code).text }}</div>
        <div class="bar">
          <i :style="{ left: pct(d.min) + '%', width: pct(d.max) - pct(d.min) + '%' }"></i>
        </div>
        <div class="temps mono">
          <b>{{ t(d.max) }}°</b>
          <span>{{ t(d.min) }}°</span>
        </div>
        <div class="pop">{{ d.pop }}%</div>
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import WeatherIcon from './WeatherIcon.vue'
import { mmdd, weatherMeta, weekdayName } from '../data/weather'

const props = defineProps({
  days: { type: Array, default: () => [] },
  selected: { type: Number, default: 0 },
  unit: { type: String, default: 'C' },
})
defineEmits(['select'])

const weekMin = computed(() => Math.min(...props.days.map((d) => d.min)))
const weekMax = computed(() => Math.max(...props.days.map((d) => d.max)))
const span = computed(() => Math.max(1, weekMax.value - weekMin.value))

function pct(v) {
  return ((v - weekMin.value) / span.value) * 100
}

function t(c) {
  return props.unit === 'C' ? Math.round(c) : Math.round((c * 9) / 5 + 32)
}

function meta(code) {
  return weatherMeta(code)
}

function dayLabel(date, i) {
  if (i === 0) return '今天'
  if (i === 1) return '明天'
  return weekdayName(date)
}
</script>

<style scoped>
.week {
  height: 100%;
  display: flex;
  flex-direction: column;
}
.week-body {
  flex: 1;
  padding: 8px 14px 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.row {
  flex: 1;
  display: grid;
  grid-template-columns: 58px 42px 1fr 78px 70px 44px;
  align-items: center;
  gap: 8px;
  padding: 0 10px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font-family: inherit;
  cursor: pointer;
  text-align: left;
  transition: background 0.2s, border-color 0.2s;
}
.row:hover {
  background: rgba(56, 214, 255, 0.08);
}
.row.active {
  background: linear-gradient(90deg, rgba(56, 214, 255, 0.16), rgba(43, 124, 255, 0.06));
  border-color: rgba(56, 214, 255, 0.4);
  box-shadow: inset 0 0 18px rgba(56, 214, 255, 0.12);
}
.date {
  display: flex;
  flex-direction: column;
  line-height: 1.25;
}
.date b {
  font-size: 14px;
  color: #e2f4ff;
  font-weight: 600;
}
.date span {
  font-size: 11px;
  color: var(--muted);
}
.desc {
  font-size: 13px;
  color: #bfe0f5;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.bar {
  position: relative;
  height: 6px;
  border-radius: 4px;
  background: linear-gradient(90deg, rgba(56, 214, 255, 0.12), rgba(255, 209, 102, 0.12));
  overflow: hidden;
}
.bar i {
  position: absolute;
  top: 0;
  bottom: 0;
  border-radius: 4px;
  background: linear-gradient(90deg, #38d6ff, #ffd166);
  box-shadow: 0 0 8px rgba(56, 214, 255, 0.5);
}
.temps {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  font-size: 15px;
}
.temps b {
  color: #fff;
  font-weight: 600;
}
.temps span {
  color: var(--muted);
}
.pop {
  text-align: right;
  font-size: 12px;
  color: #6fb6e8;
}
</style>
