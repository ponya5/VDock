<template>
  <div class="live-key settings-isolate">
    <div class="preview-key-face">
      <DeckButton ref="keyFace" :button="sample" :button-size="scale" :show-labels="labels"
        :show-tooltips="false" aria-hidden="true" inert />
      <button type="button" aria-label="Replay preview" class="replay-hit" @click="play" />
    </div>
    <div class="preview-description">
      <strong aria-live="polite">{{ name }} · {{ motionName(animation) }}</strong>
      <span v-if="button.layers?.icon?.loop">Icon · {{ iconMotionName(button.layers.icon.loop) }}</span>
      <span v-if="button.layers?.highlight" class="preview-highlight">{{ button.layers.highlight.mode }} highlight</span>
      <span v-if="!settings.animationsEnabled">Animations off in Settings</span>
      <span v-else-if="reduced">Reduced motion enabled</span>
      <span v-else-if="animation === 'quiet' && !button.layers?.icon?.loop">Still · No press effect</span>
      <button v-else type="button" @click="play"><FontAwesomeIcon :icon="['fas','rotate-right']" /> Replay</button>
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, provide, ref, watch } from 'vue'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import DeckButton from './DeckButton.vue'
import { useSettingsStore } from '@/stores/settings'
import { mobileTileMotion, mobileTileLook } from '@/utils/tileLook'
import { iconMotionName } from '@/utils/iconMotion'
import { motionName, pressMotion } from '@/utils/keyMotion'
import { resolveButtonVisual } from '@/utils/buttonVisual'
import type { Button } from '@/types'

const props = defineProps<{ button: Button; replay: number; scale?: number; labels?: boolean }>()
const keyFace = ref<InstanceType<typeof DeckButton>>()
const settings = useSettingsStore()
const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
// Never let the applied device theme mask a draft. Resolve By action first,
// then replace the real action so widget, slider and hold handlers cannot run.
provide(mobileTileMotion, computed(() => undefined))
provide(mobileTileLook, computed(() => 'saved' as const))
const finish = computed(() => resolveButtonVisual(props.button).effect.type)
const name = computed(() => {
  const id = finish.value
  return id === 'none' ? 'Classic' : id[0].toUpperCase() + id.slice(1)
})
const animation = computed(() => pressMotion(props.button))
const sample = computed<Button>(() => {
  const key = props.button
  return {
    id: 'preview-button', enabled: true, label: key.label || 'Preview', shape: key.shape,
    icon_type: key.icon_type || 'fontawesome', icon: key.icon || ['fas','star'],
    position: { row: 0, col: 0 }, size: { rows: 1, cols: 1 },
    style: key.style, media_url: key.media_url, media_type: key.media_type,
    layers: { ...key.layers, effect: { tint: 'brand', ...key.layers?.effect, type: finish.value } },
    action: { type: 'cross_platform', config: { action: key.action?.type === 'cross_platform' ? key.action.config?.action : 'preview' } }
  }
})
function play() { keyFace.value?.replayPreview() }
watch([() => props.replay, finish, animation, () => props.button.layers?.icon?.loop], play, { flush: 'post' })
</script>

<style scoped>
.live-key { display: flex; align-items: center; justify-content: center; gap: 14px; width: 100%; min-width: 0; color: #f4f6ff; }
.preview-key-face { width: var(--sample-w,100px); height: var(--sample-h,90px); position: relative; flex: none; }
.preview-key-face :deep(.deck-button) { width: 100% !important; height: 100% !important; min-width: 0; min-height: 0; margin: 0; }
.replay-hit { position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; border: none; border-radius: 16px; background: transparent; cursor: pointer; }
.preview-highlight::first-letter { text-transform: uppercase; }
.preview-description { flex: 0 1 144px; display: flex; align-items: flex-start; flex-direction: column; gap: 3px; min-width: 0; font-size: .87rem; line-height: 1.24; overflow-wrap: anywhere; }
.preview-description span { color: #c6d3e6; font-size: .8rem; }
.preview-description button { display: flex; align-items: center; gap: 7px; background: transparent; color: #96f3db; padding: 0 5px; font: inherit; border: 0; min-height: 44px; cursor: pointer; }
</style>
