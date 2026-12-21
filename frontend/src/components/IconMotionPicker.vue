<template>
  <div class="icon-picker settings-isolate">
    <div class="icon-options" role="group" aria-label="Icon animation">
      <button v-for="[id, label, description, glyph] in iconMotions" :key="id" type="button"
        class="icon-choice" :data-loop="id" :title="description" :aria-pressed="modelValue === id"
        @click="emit('update:modelValue', id)">
        <FontAwesomeIcon v-if="modelValue === id" class="selected-mark" :icon="['fas', 'check']" />
        <FontAwesomeIcon :icon="['fas', glyph]" class="motion-sample"
          :class="settings.animationsEnabled && id !== 'none' && 'loop-' + id" />
        <span>{{ label }}</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { useSettingsStore } from '@/stores/settings'
import { iconMotions } from '@/utils/iconMotion'

defineProps<{ modelValue: string }>()
const emit = defineEmits<{ 'update:modelValue': [id: string] }>()
const settings = useSettingsStore()
</script>

<style scoped>
.icon-picker { container-type: inline-size; width: 100%; }
.icon-options {
  display: grid; grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px; width: 100%; min-width: 0;
}
@container (max-width: 580px) { .icon-options { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
@container (max-width: 390px) { .icon-options { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@container (max-width: 280px) { .icon-options { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.icon-choice {
  display: grid; place-items: center; align-content: center; gap: 11px;
  position: relative; min-height: 88px; padding: 10px 3px; cursor: pointer;
  font: inherit; font-size: .88rem; font-weight: 600; color: #d1d9ec;
  background: radial-gradient(ellipse at 50% 0%, #8daaff13, transparent 90%), #181e2a;
  border: 1px solid #ffffff16; border-radius: 13px; touch-action: manipulation;
  transition: border-color 160ms ease, background-color 160ms ease;
}
.motion-sample { font-size: 1.42rem; color: #b7caff; }
.icon-choice:nth-child(n+5) .motion-sample { color: #c5b4fa; }
.icon-choice:nth-child(n+9) .motion-sample { color: #ffc5a2; }
.icon-choice:not(:hover, :focus-visible, [aria-pressed=true]) .motion-sample { animation: none; filter: none; }
.icon-choice:hover { border-color: #a6c3ff88; }
.icon-choice:focus-visible { outline: 2px solid #a6c3ff; outline-offset: 2px; }
.icon-choice[aria-pressed=true] { color: #eefff9; background-color: #1b393c; border-color: #76e0ce; }
.icon-choice[aria-pressed=true] :is(.motion-sample, .selected-mark) { color: #85efdb; }
.selected-mark { position: absolute; top: 8px; right: 8px; font-size: .75rem; }
</style>
