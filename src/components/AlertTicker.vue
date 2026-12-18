<template>
  <div class="ticker">
    <span class="badge">气象提示</span>
    <div ref="vp" class="ticker-scroll">
      <div ref="track" class="track">
        <span>{{ text }}</span>
        <span aria-hidden="true">{{ text }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

const props = defineProps({
  messages: { type: Array, default: () => [] },
})

const text = computed(() => props.messages.join('　◆　'))
const vp = ref(null)
const track = ref(null)
let timer = null

onMounted(() => {
  timer = setInterval(() => {
    const box = vp.value
    const line = track.value
    if (!box || !line) return
    box.scrollLeft += 1.2
    if (box.scrollLeft >= line.scrollWidth / 2) box.scrollLeft = 0
  }, 30)
})

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})
</script>

<style scoped>
.ticker {
  height: 38px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 24px;
  border-top: 1px solid rgba(56, 214, 255, 0.16);
  background: linear-gradient(90deg, rgba(8, 30, 54, 0.9), rgba(4, 14, 26, 0.9));
  overflow: hidden;
}
.badge {
  flex: none;
  font-size: 12px;
  color: #03101f;
  background: linear-gradient(90deg, #38d6ff, #2b7cff);
  padding: 3px 12px;
  border-radius: 3px;
  letter-spacing: 1px;
  font-weight: 600;
}
.ticker-scroll {
  flex: 1;
  overflow: hidden;
}
.track {
  display: inline-flex;
  white-space: nowrap;
}
.track span {
  padding-right: 80px;
  font-size: 13px;
  color: #9fc6e6;
  letter-spacing: 0.5px;
}
</style>

