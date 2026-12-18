<template>
  <div class="panel life">
    <div class="panel-title">
      生活指数
      <span class="sub">基于当日预报</span>
    </div>
    <div class="life-grid">
      <div v-for="it in items" :key="it.label" class="cell">
        <span class="dot" :style="{ background: it.color, boxShadow: `0 0 10px ${it.color}` }"></span>
        <div class="txt">
          <em>{{ it.label }}</em>
          <b>{{ it.value }}</b>
          <i>{{ it.hint }}</i>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
defineProps({
  items: { type: Array, default: () => [] },
})
</script>

<style scoped>
.life {
  height: 100%;
  display: flex;
  flex-direction: column;
}
.life-grid {
  flex: 1;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  padding: 8px 16px 14px;
}
.cell {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 6px;
  background: rgba(12, 40, 70, 0.4);
  border: 1px solid rgba(56, 214, 255, 0.12);
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex: none;
}
.txt {
  display: flex;
  flex-direction: column;
  line-height: 1.25;
  min-width: 0;
}
.txt em {
  font-style: normal;
  font-size: 11px;
  color: var(--muted);
}
.txt b {
  font-size: 17px;
  color: #e2f4ff;
  font-weight: 600;
}
.txt i {
  font-style: normal;
  font-size: 10px;
  color: rgba(127, 163, 196, 0.85);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
