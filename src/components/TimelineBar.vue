<template>
  <div class="timeline panel">
    <button class="play" :title="playing ? '暂停' : '播放'" @click="$emit('toggle')">
      <span v-if="!playing" class="tri"></span>
      <span v-else class="pause"><i></i><i></i></span>
    </button>

    <div class="track">
      <input
        type="range"
        min="0"
        max="23"
        step="1"
        :value="modelValue"
        :style="{ '--p': (modelValue / 23) * 100 + '%' }"
        @input="$emit('update:modelValue', Number($event.target.value))"
      />
      <div class="ticks">
        <span v-for="h in [0, 6, 12, 18, 23]" :key="h">{{ String(h).padStart(2, '0') }}:00</span>
      </div>
    </div>

    <div class="now mono">{{ String(modelValue).padStart(2, '0') }}:00</div>
  </div>
</template>

<script setup>
defineProps({
  modelValue: { type: Number, default: 0 },
  playing: { type: Boolean, default: false },
})
defineEmits(['update:modelValue', 'toggle'])
</script>

<style scoped>
.timeline {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 0 22px;
  height: 100%;
}
.play {
  flex: none;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1px solid rgba(56, 214, 255, 0.5);
  background: radial-gradient(circle at 50% 40%, rgba(56, 214, 255, 0.22), rgba(6, 24, 44, 0.9));
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 0 16px rgba(56, 214, 255, 0.25);
}
.tri {
  width: 0;
  height: 0;
  border-left: 13px solid #9fe8ff;
  border-top: 8px solid transparent;
  border-bottom: 8px solid transparent;
  margin-left: 4px;
}
.pause {
  display: flex;
  gap: 4px;
}
.pause i {
  width: 4px;
  height: 16px;
  background: #9fe8ff;
  border-radius: 2px;
}
.track {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
input[type="range"] {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 6px;
  border-radius: 4px;
  background: linear-gradient(
    90deg,
    #38d6ff 0 var(--p),
    rgba(120, 180, 230, 0.18) var(--p) 100%
  );
  outline: none;
  cursor: pointer;
}
input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #eaf9ff;
  border: 3px solid #38d6ff;
  box-shadow: 0 0 12px rgba(56, 214, 255, 0.8);
}
input[type="range"]::-moz-range-thumb {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #eaf9ff;
  border: 3px solid #38d6ff;
}
.ticks {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: rgba(127, 163, 196, 0.8);
}
.now {
  flex: none;
  min-width: 78px;
  text-align: right;
  font-size: 24px;
  color: #eaf9ff;
  letter-spacing: 1px;
}
</style>
