<template>
  <dialog ref="sheet" class="look-sheet" aria-labelledby="look-title" @close="emit('close')" @click.self="sheet?.close()">
    <section>
      <header>
        <h2 id="look-title">Tile styles</h2>
        <button type="button" aria-label="Cancel" @click="sheet?.close()"><FontAwesomeIcon :icon="['fas','xmark']" /></button>
      </header>
      <div class="look-controls">
        <div class="look-list">
          <button v-for="item in tileLooks" :key="item.id" type="button" :aria-pressed="item.id === choice"
            :data-look="item.id" @click="choose(item.id)">
            <span class="sample" :class="'deck-button-' + example(item.id)">
              <FontAwesomeIcon :icon="['fas',item.icon]" />
            </span>
            <strong>{{ item.name }} <FontAwesomeIcon v-if="item.id === choice" :icon="['fas','check']" /></strong>
            <small>{{ item.note }}</small>
          </button>
        </div>
        <div class="look-trial">
          <label>Press animation
            <select v-model="motion" @change="replay++">
              <option v-if="choice === 'saved'" value="saved">As saved</option>
              <option v-for="[id, name] in motions" :key="id" :value="id">{{ name }}</option>
            </select>
          </label>
          <LiveKeyPreview :button="preview" :replay="replay" />
          <button type="button" class="apply-look" @click="apply">{{ choice === 'saved' && motion === 'saved' ? 'Restore saved styles' : 'Use on this device' }}</button>
        </div>
      </div>
    </section>
  </dialog>
</template>

<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { useDevicePrefs } from '@/services/devicePrefs'
import { useDashboardStore } from '@/stores/dashboard'
import { tileLooks, type TileLook } from '@/utils/tileLook'
import { keyMotions, familiarMotions, setPressMotion } from '@/utils/keyMotion'
import LiveKeyPreview from './LiveKeyPreview.vue'
import type { Button, ButtonAnimation } from '@/types'

const emit = defineEmits<{ close: [] }>()
const prefs = useDevicePrefs()
const dashboard = useDashboardStore()
const motions = [...keyMotions, ...familiarMotions]
const choice = ref<TileLook>(prefs.tileLook ?? 'saved')
const motion = ref<ButtonAnimation | 'saved'>(prefs.tileMotion ?? (choice.value === 'saved' ? 'saved' : 'none'))
const replay = ref(0)
const mixIndex = ref(0)
const sheet = ref<HTMLDialogElement>()
const mix = ['orbit', 'prism', 'carbon'] as const
function example(id: TileLook) {
  if (id === 'mix') return mix[mixIndex.value % mix.length]
  return id === 'saved' ? 'none' : id
}
const preview = computed<Button>(() => {
  const saved = dashboard.currentPage?.buttons.find(key => key.action)
  const sample: Button = choice.value === 'saved' && saved ? { ...saved } : {
    id: 'style-sample', label: 'Play', shape: 'rounded', enabled: true,
    action: { type: 'cross_platform', config: { action: 'preview' } },
    position: { row: 0, col: 0 }, size: { rows: 1, cols: 1 },
    icon_type: 'fontawesome', icon: ['fas','play'],
    layers: { effect: { type: example(choice.value), tint: 'brand' } }
  }
  if (motion.value !== 'saved') setPressMotion(sample, motion.value)
  return sample
})
function choose(id: TileLook) {
  if (id === 'mix' && choice.value === id) mixIndex.value++
  if (id === 'saved') motion.value = 'saved'
  else if (motion.value === 'saved') motion.value = 'none'
  choice.value = id
  replay.value++
}
function apply() {
  prefs.tileLook = choice.value
  prefs.tileMotion = motion.value === 'saved' ? undefined : motion.value
  sheet.value?.close()
}
onMounted(() => sheet.value?.showModal())
</script>

<style scoped>
.look-sheet {
  margin: auto; padding: 0; width: min(480px, 96vw); max-width: none;
  max-height: calc(100dvh - 20px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
  border-radius: 22px; background: #111928; color: #f2f5ff; border: 1px solid #40516b;
  box-shadow: 0 20px 70px #02061188; overscroll-behavior: contain;
}
.look-sheet::backdrop { background: #020715aa; backdrop-filter: blur(7px); }
section { padding: 12px; }
header { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
h2 { font-size: 1.375rem; letter-spacing: -.04em; margin: 0; }
small { color: #acbdd7; font-size: .75rem; margin: 3px 0 0; }
button,select { font: inherit; color: inherit; background: #1a2436; border: 1px solid #344058; border-radius: 13px; min-height: 44px; touch-action: manipulation; }
header button { min-width: 44px; }
.look-controls { display: grid; gap: 10px; }
.look-list { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 7px; }
.look-list button { padding: 6px; display: grid; justify-items: center; }
.look-list button[aria-pressed=true] { border-color: #7bf3d2; background: #1b3740; }
strong { margin-top: 6px; font-size: .875rem; }
strong svg { color: #7bf3d2; }
.sample { width: 100%; height: clamp(36px,7dvh,68px); border-radius: 10px; display: grid; place-items: center; font-size: 1.35rem; color: var(--key-accent,#ccddff); }
.sample.deck-button-glass { background: linear-gradient(153deg,#7992b455,#172646aa), #0d1728 !important; border: 1px solid #b6c7ec77; }
.sample.deck-button-none { border: 1px dashed #a3b7cb66; }
.look-trial { display: grid; gap: 10px; align-content: center; min-width: 0; }
.look-trial label { display: flex; align-items: center; gap: 6px; font-size: .875rem; justify-content: space-between; }
select { padding: 0 8px; font-size: 1rem; max-width: 54%; }
.live-key { padding: 6px; border-radius: 16px; background: #0a1120; --sample-h: 78px; }
.apply-look { width: 100%; background: #84e7cd; color: #092728; font-weight: 700; }
@media (max-height: 690px) {
  small { display: none; }
  .sample { height: 34px; }
  .live-key { --sample-h: 65px; --sample-w: 80px; }
  .look-list button { padding: 4px; }
}
@media (orientation: landscape) and (min-width: 520px) {
  .look-sheet { width: min(750px,96vw); }
  .look-controls { grid-template-columns: 1fr 1fr; }
  section { padding: 8px 12px; }
  .look-trial label { flex-wrap: wrap; }
  .look-list button { min-height: 0; }
  .sample { height: clamp(26px,9dvh,56px); }
  strong { font-size: .8rem; margin-top: 3px; }
}
</style>
