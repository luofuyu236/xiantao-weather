<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 100 100"
    class="weather-icon"
    :class="[type, { animated }]"
    role="img"
    :aria-label="type"
  >
    <defs>
      <linearGradient :id="`${uid}-cloud`" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#f2fbff" />
        <stop offset="100%" stop-color="#8fc4ea" />
      </linearGradient>
      <linearGradient :id="`${uid}-drop`" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#9fe8ff" />
        <stop offset="100%" stop-color="#2b8cff" />
      </linearGradient>
    </defs>

    <template v-if="type === 'sun'">
      <circle cx="50" cy="50" r="26" fill="#ffd166" opacity="0.16" />
      <g class="rays" stroke="#ffd166" stroke-width="3.2" stroke-linecap="round">
        <line
          v-for="a in [0, 45, 90, 135, 180, 225, 270, 315]"
          :key="a"
          x1="50"
          y1="9"
          x2="50"
          y2="19"
          :transform="`rotate(${a} 50 50)`"
        />
      </g>
      <circle class="sun-core" cx="50" cy="50" r="17" fill="#ffd166" />
    </template>

    <template v-else-if="type === 'partly'">
      <g transform="translate(-14,-16)">
        <circle cx="50" cy="50" r="20" fill="#ffd166" opacity="0.14" />
        <g class="rays" stroke="#ffd166" stroke-width="2.6" stroke-linecap="round">
          <line
            v-for="a in [0, 45, 90, 135, 180, 225, 270, 315]"
            :key="a"
            x1="50"
            y1="16"
            x2="50"
            y2="23"
            :transform="`rotate(${a} 50 50)`"
          />
        </g>
        <circle class="sun-core" cx="50" cy="50" r="12" fill="#ffd166" />
      </g>
      <path
        class="cloud-shape"
        d="M30 78c-8.3 0-15-6.7-15-15s6.7-15 15-15c2.3-9.4 10.7-16.4 20.8-16.4 11.8 0 21.4 9.6 21.4 21.4 8.8 0 16 7.2 16 16s-7.2 16-16 16H30z"
        :fill="`url(#${uid}-cloud)`"
        opacity="0.96"
      />
    </template>

    <template v-else-if="type === 'cloud'">
      <path
        class="cloud-shape"
        d="M27 68c-8.8 0-16-7.2-16-16s7.2-16 16-16c2.4-10 11.4-17.5 22.2-17.5 12.6 0 22.8 10.2 22.8 22.8 9.4 0 17 7.6 17 17s-7.6 17-17 17H27z"
        :fill="`url(#${uid}-cloud)`"
      />
      <ellipse cx="45" cy="42" rx="16" ry="7" fill="#ffffff" opacity="0.32" />
    </template>

    <template v-else-if="type === 'rain' || type === 'drizzle' || type === 'heavy-rain'">
      <path
        class="cloud-shape"
        d="M27 60c-8.8 0-16-7.2-16-16s7.2-16 16-16c2.4-10 11.4-17.5 22.2-17.5 12.6 0 22.8 10.2 22.8 22.8 9.4 0 17 7.6 17 17s-7.6 17-17 17H27z"
        :fill="`url(#${uid}-cloud)`"
      />
      <g
        v-for="(x, i) in type === 'heavy-rain' ? [30, 42, 54, 66] : [36, 50, 64]"
        :key="x"
        class="drop"
        :style="{ animationDelay: `${i * 0.18}s` }"
      >
        <line
          :x1="x"
          y1="68"
          :x2="x - 4"
          :y2="type === 'drizzle' ? 76 : 84"
          :stroke="`url(#${uid}-drop)`"
          :stroke-width="type === 'heavy-rain' ? 4 : 3"
          stroke-linecap="round"
        />
      </g>
    </template>

    <template v-else-if="type === 'snow'">
      <path
        class="cloud-shape"
        d="M27 58c-8.8 0-16-7.2-16-16s7.2-16 16-16c2.4-10 11.4-17.5 22.2-17.5 12.6 0 22.8 10.2 22.8 22.8 9.4 0 17 7.6 17 17s-7.6 17-17 17H27z"
        :fill="`url(#${uid}-cloud)`"
      />
      <g
        v-for="(p, i) in [
          [34, 72],
          [50, 76],
          [66, 72],
          [42, 86],
          [58, 86],
        ]"
        :key="i"
        class="snowflake"
        :style="{ animationDelay: `${i * 0.35}s` }"
      >
        <circle :cx="p[0]" :cy="p[1]" r="3.2" fill="#e8f8ff" />
      </g>
    </template>

    <template v-else-if="type === 'thunder'">
      <path
        class="cloud-shape"
        d="M27 58c-8.8 0-16-7.2-16-16s7.2-16 16-16c2.4-10 11.4-17.5 22.2-17.5 12.6 0 22.8 10.2 22.8 22.8 9.4 0 17 7.6 17 17s-7.6 17-17 17H27z"
        :fill="`url(#${uid}-cloud)`"
      />
      <polygon points="54,58 42,80 51,80 45,96 64,72 54,72" fill="#ffd166" />
    </template>

    <template v-else-if="type === 'fog'">
      <path
        class="cloud-shape"
        d="M27 56c-8.8 0-16-7.2-16-16s7.2-16 16-16c2.4-10 11.4-17.5 22.2-17.5 12.6 0 22.8 10.2 22.8 22.8 9.4 0 17 7.6 17 17s-7.6 17-17 17H27z"
        :fill="`url(#${uid}-cloud)`"
        opacity="0.9"
      />
      <g stroke="#cfe8f8" stroke-width="3.4" stroke-linecap="round" opacity="0.75">
        <line x1="22" y1="70" x2="78" y2="70" />
        <line x1="30" y1="79" x2="70" y2="79" />
        <line x1="24" y1="88" x2="62" y2="88" />
      </g>
    </template>
  </svg>
</template>

<script setup>
const props = defineProps({
  type: { type: String, default: 'cloud' },
  size: { type: Number, default: 120 },
  animated: { type: Boolean, default: true },
})

const uid = 'w' + Math.random().toString(36).slice(2, 8)
</script>

<style scoped>
.weather-icon {
  display: block;
  overflow: visible;
  filter: drop-shadow(0 10px 18px rgba(10, 40, 80, 0.45));
}
.animated .rays {
  transform-origin: 50px 50px;
  animation: spin 30s linear infinite;
}
.animated .sun-core {
  transform-origin: 50px 50px;
  animation: breathe 4.5s ease-in-out infinite;
}
.animated .drop {
  animation: drop 1.15s linear infinite;
}
.animated .snowflake {
  animation: snow 2.6s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes breathe {
  50% {
    transform: scale(1.06);
    opacity: 0.9;
  }
}
@keyframes drop {
  0% {
    transform: translateY(0);
    opacity: 0;
  }
  25% {
    opacity: 1;
  }
  100% {
    transform: translateY(12px);
    opacity: 0;
  }
}
@keyframes snow {
  0% {
    transform: translateY(0);
    opacity: 0;
  }
  30% {
    opacity: 1;
  }
  100% {
    transform: translateY(10px);
    opacity: 0;
  }
}
</style>
