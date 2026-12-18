<template>
  <div ref="el" class="chart"></div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as echarts from 'echarts'
import { weatherMeta } from '../data/weather'

const props = defineProps({
  hours: { type: Array, default: () => [] },
  unit: { type: String, default: 'C' },
  selected: { type: Number, default: 0 },
})
const emit = defineEmits(['select'])

const el = ref(null)
let chart = null

function conv(c) {
  return props.unit === 'C' ? Math.round(c) : Math.round((c * 9) / 5 + 32)
}

function render() {
  if (!chart) return
  const hours = props.hours || []
  const labels = hours.map((h) => `${String(h.hour).padStart(2, '0')}:00`)
  const temps = hours.map((h) => conv(h.temp))
  const pops = hours.map((h) => h.pop)
  const sym = props.unit === 'C' ? '°C' : '°F'
  const markLabel = labels[props.selected]

  chart.setOption(
    {
      backgroundColor: 'transparent',
      animationDuration: 500,
      grid: { left: 54, right: 56, top: 48, bottom: 34 },
      legend: {
        top: 8,
        left: 68,
        itemWidth: 18,
        itemHeight: 8,
        textStyle: { color: '#9fc6e6', fontSize: 12 },
        data: ['气温', '降水概率'],
      },
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(4, 18, 34, 0.96)',
        borderColor: 'rgba(56, 214, 255, 0.35)',
        textStyle: { color: '#d9ecff', fontSize: 12 },
        axisPointer: { type: 'cross', lineStyle: { color: 'rgba(56, 214, 255, 0.45)' } },
        formatter(params) {
          const i = params[0].dataIndex
          const h = hours[i]
          const m = weatherMeta(h.code)
          return [
            `<b>${labels[i]}</b>　${m.text}`,
            `气温 ${temps[i]}${sym}　体感 ${conv(h.feels)}${sym}`,
            `降水概率 ${h.pop}%　湿度 ${h.humidity}%`,
            `风速 ${h.wind.toFixed(1)} m/s　能见度 ${h.visibility.toFixed(1)} km`,
          ].join('<br/>')
        },
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: labels,
        axisLine: { lineStyle: { color: 'rgba(120, 180, 230, 0.3)' } },
        axisTick: { show: false },
        axisLabel: { color: '#7fa3c4', fontSize: 11, interval: 2 },
      },
      yAxis: [
        {
          type: 'value',
          name: sym,
          nameTextStyle: { color: '#7fa3c4', padding: [0, 0, 0, -20] },
          axisLabel: { color: '#7fa3c4', fontSize: 11 },
          splitLine: { lineStyle: { color: 'rgba(120, 180, 230, 0.12)' } },
        },
        {
          type: 'value',
          name: '降水 %',
          min: 0,
          max: 100,
          nameTextStyle: { color: '#7fa3c4' },
          axisLabel: { show: false },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: '气温',
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 7,
          showSymbol: false,
          lineStyle: {
            width: 3,
            color: '#38d6ff',
            shadowColor: 'rgba(56, 214, 255, 0.55)',
            shadowBlur: 12,
          },
          itemStyle: { color: '#38d6ff', borderColor: '#03101f', borderWidth: 2 },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(56, 214, 255, 0.36)' },
              { offset: 1, color: 'rgba(56, 214, 255, 0)' },
            ]),
          },
          data: temps,
          markLine: markLabel
            ? {
                silent: true,
                symbol: 'none',
                label: { show: false },
                lineStyle: { color: 'rgba(255, 209, 102, 0.85)', type: 'dashed', width: 1 },
                data: [{ xAxis: markLabel }],
              }
            : undefined,
        },
        {
          name: '降水概率',
          type: 'bar',
          yAxisIndex: 1,
          barWidth: 9,
          itemStyle: {
            borderRadius: [4, 4, 0, 0],
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(43, 124, 255, 0.85)' },
              { offset: 1, color: 'rgba(43, 124, 255, 0.1)' },
            ]),
          },
          data: pops,
        },
      ],
    },
    true
  )
}

function onResize() {
  chart && chart.resize()
}

onMounted(() => {
  chart = echarts.init(el.value)
  chart.on('click', (p) => {
    if (typeof p.dataIndex === 'number') emit('select', p.dataIndex)
  })
  render()
  window.addEventListener('resize', onResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  chart && chart.dispose()
  chart = null
})

watch(
  () => [props.hours, props.unit, props.selected],
  () => render(),
  { deep: true }
)
</script>

<style scoped>
.chart {
  width: 100%;
  height: 100%;
}
</style>
