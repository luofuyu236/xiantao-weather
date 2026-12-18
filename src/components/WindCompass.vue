<template>
  <div class="panel wind">
    <div class="panel-title">
      风力风向
      <span class="sub">实时</span>
    </div>
    <div class="wind-body">
      <svg viewBox="0 0 200 200" class="compass">
        <circle cx="100" cy="100" r="86" fill="rgba(6, 24, 44, 0.55)" stroke="rgba(56, 214, 255, 0.25)" />
        <circle cx="100" cy="100" r="66" fill="none" stroke="rgba(56, 214, 255, 0.12)" stroke-dasharray="2 6" />
        <g>
          <line
            v-for="a in ticks"
            :key="a"
            x1="100"
            y1="16"
            x2="100"
            y2="24"
            stroke="rgba(120, 180, 230, 0.5)"
            stroke-width="2"
            :transform="`rotate(${a} 100 100)`"
          />
        </g>
        <text x="100" y="42" text-anchor="middle" class="cardinal">北</text>
        <text x="166" y="106" text-anchor="middle" class="cardinal">东</text>
        <text x="100" y="170" text-anchor="middle" class="cardinal">南</text>
        <text x="34" y="106" text-anchor="middle" class="cardinal">西</text>

        <g class="needle" :style="{ transform: `rotate(${dir}deg)` }">
          <line x1="100" y1="100" x2="100" y2="46" stroke="rgba(56, 214, 255, 0.35)" stroke-width="2" />
          <polygon points="100,34 92,62 100,55 108,62" fill="#38d6ff" />
        </g>
        <circle cx="100" cy="100" r="10" fill="#0a2138" stroke="#38d6ff" stroke-width="2" />
        <circle cx="100" cy="100" r="3.5" fill="#38d6ff" />
      </svg>

      <div class="info">
        <div class="dir">{{ name }}风</div>
        <div class="speed mono">{{ speed.toFixed(1) }}<span>m/s</span></div>
        <div class="meta">日最大风速 {{ max.toFixed(1) }} m/s</div>
        <div class="meta">风向 {{ Math.round(dir) }}°</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { windName } from '../data/weather'

const props = defineProps({
  speed: { type: Number, default: 0 },
  dir: { type: Number, default: 0 },
  max: { type: Number, default: 0 },
})

const ticks = [0, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180, 195, 210, 225, 240, 255, 270, 285, 300, 315, 330, 345]
const name = computed(() => windName(props.dir))
</script>

<style scoped>
.wind {
  height: 100%;
  display: flex;
  flex-direction: column;
}
.wind-body {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-around;
  gap: 6px;
  padding: 4px 14px 10px;
}
.compass {
  width: 196px;
  height: 196px;
}
.cardinal {
  fill: #9fc6e6;
  font-size: 13px;
}
.needle {
  transform-origin: 100px 100px;
  transition: transform 0.7s cubic-bezier(0.22, 1, 0.36, 1);
}
.info {
  min-width: 150px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.dir {
  font-size: 21px;
  color: #e2f4ff;
  letter-spacing: 2px;
}
.speed {
  font-size: 42px;
  color: #fff;
  line-height: 1.05;
}
.speed span {
  margin-left: 6px;
  font-size: 13px;
  color: var(--muted);
}
.meta {
  font-size: 12px;
  color: var(--muted);
}
</style>
