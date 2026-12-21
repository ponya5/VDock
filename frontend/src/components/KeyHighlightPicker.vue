<template>
  <fieldset class="highlight-picker">
    <legend>Button highlight</legend>
    <p>Highlight this button even when you’re not pressing it.</p>
    <div class="highlight-choices">
      <button v-for="choice in options" :key="choice.id" type="button"
        :aria-pressed="mode === choice.id" :data-option="choice.id" @click="choose(choice.id)">
        <KeyHighlight v-if="choice.id !== 'off' && mode === choice.id" :highlight="{ mode: choice.id, color }"
          :animated="settings.animationsEnabled" />
        {{ choice.label }}
      </button>
    </div>
    <div class="highlight-colors">
      <span>Color</span>
      <button v-for="[label, hex] in colors" :key="hex" type="button" :title="label"
        :aria-label="label" :aria-pressed="color === hex" :style="{ '--swatch': hex }" @click="paint(hex)" />
      <label>Custom
        <input type="color" aria-label="Custom highlight color" :value="color"
          @input="paint(($event.target as HTMLInputElement).value)" />
      </label>
    </div>
  </fieldset>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useSettingsStore } from '@/stores/settings'
import type { ButtonHighlight } from '@/types'
import KeyHighlight from './KeyHighlight.vue'

const props = defineProps<{ modelValue?: ButtonHighlight }>()
const emit = defineEmits<{ 'update:modelValue': [value: ButtonHighlight | undefined] }>()
const settings = useSettingsStore()
const options = [
  { id: 'off', label: 'Off' }, { id: 'steady', label: 'Steady' },
  { id: 'breathe', label: 'Breathe' }, { id: 'comet', label: 'Comet' },
  { id: 'sweep', label: 'Sweep' }, { id: 'aurora', label: 'Aurora' },
] as const
const colors = [
  ['Mint', '#63efc7'], ['Sky', '#78baff'], ['Violet', '#bd98ff'],
  ['Rose', '#ff839b'], ['Amber', '#ffc369'], ['White', '#ffffff'],
] as const
const mode = computed(() => props.modelValue?.mode ?? 'off')
const color = ref<string>(props.modelValue?.color ?? colors[0][1])
watch(() => props.modelValue?.color, value => { if (value) color.value = value })
function choose(value: ButtonHighlight['mode'] | 'off') {
  emit('update:modelValue', value === 'off' ? undefined : { mode: value, color: color.value })
}
function paint(value: string) {
  color.value = value
  choose(mode.value === 'off' ? 'steady' : mode.value)
}
</script>

<style scoped>
.highlight-picker { margin: 0 0 18px; padding: 0; border: 0; min-width: 0; }
legend { font-weight: 650; }
p { margin: 4px 0 12px; color: #afbed6; font-size: .84rem; }
.highlight-choices { display: grid; gap: 9px; grid-template-columns: repeat(auto-fit, minmax(78px, 1fr)); }
button, label { min-height: 44px; color: inherit; background: #182336; border: none; border-radius: 12px; cursor: pointer; }
.highlight-choices button { position: relative; font-size: .84rem; font-weight: 600; }
.highlight-choices button[aria-pressed=true] { outline: 2px solid #f6faff; outline-offset: 2px; background: #304562; }
.highlight-colors, label { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; font-size: .84rem; }
.highlight-colors { margin-top: 10px; }
.highlight-colors span { margin-right: 6px; }
.highlight-colors button { width: 42px; background: radial-gradient(circle, var(--swatch) 11px, transparent 12px); }
.highlight-colors button[aria-pressed=true] { outline: 2px solid var(--swatch); outline-offset: -7px; border-radius: 50%; }
label { padding: 0 10px; gap: 10px; }
input[type=color] { width: 30px; height: 30px; border: none; background: transparent; cursor: pointer; }
</style>
