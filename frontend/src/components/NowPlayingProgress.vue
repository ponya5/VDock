<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { seekNowPlaying, type NowPlayingTrack } from '@/services/nowPlaying'

const props = defineProps<{ track: NowPlayingTrack; disabled?: boolean }>()
const duration = computed(() => props.track.duration_s ?? 0)
const interactive = computed(() => props.track.can_seek && !props.disabled)
const rail = ref<HTMLElement>()
const preview = ref<number | null>(null)
const pending = ref(false)
const failed = ref(false)
const now = ref(Date.now())
let pointer: number | null = null
let errorTimer: number | undefined

function reset() {
  pointer = null
  preview.value = null
  pending.value = false
  failed.value = false
  window.clearTimeout(errorTimer)
}

watch(() => props.track, (track, _, cleanup) => {
  reset()
  now.value = Date.now()
  const timer = track.playing && duration.value
    ? window.setInterval(() => { now.value = Date.now() }, 250) : undefined
  cleanup(() => { window.clearInterval(timer); reset() })
}, { immediate: true })

const position = computed(() => {
  const t = props.track
  const elapsed = t.playing && t.receivedAt ? Math.max(0, now.value - t.receivedAt) / 1000 : 0
  return preview.value ?? Math.min(duration.value, Math.max(0, (t.position_s ?? 0) + elapsed))
})

function clock(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')
}

async function commit(seconds: number) {
  if (!interactive.value || pending.value) return
  const track = props.track
  pending.value = true
  failed.value = false
  preview.value = Math.max(0, Math.min(duration.value, seconds))
  try {
    await seekNowPlaying(track, preview.value)
  } catch {
    if (props.track === track) {
      failed.value = true
      window.clearTimeout(errorTimer)
      errorTimer = window.setTimeout(() => { failed.value = false }, 2500)
    }
  } finally {
    if (props.track === track) {
      pending.value = false
      preview.value = null
    }
  }
}

function move(e: PointerEvent) {
  if (pointer !== e.pointerId || !rail.value) return
  const { left, width } = rail.value.getBoundingClientRect()
  if (width) preview.value = Math.max(0, Math.min(1, (e.clientX - left) / width)) * duration.value
}
function start(e: PointerEvent) {
  if (!interactive.value || pending.value || pointer !== null || e.button !== 0) return
  const slider = e.currentTarget as HTMLElement
  slider.setPointerCapture(e.pointerId)
  pointer = e.pointerId
  failed.value = false
  move(e)
}
function finish(e: PointerEvent) {
  if (pointer !== e.pointerId) return
  move(e)
  pointer = null
  if (preview.value !== null) void commit(preview.value)
}
function cancel(e: PointerEvent) {
  if (pointer === e.pointerId) reset()
}
function onKey(e: KeyboardEvent) {
  const targets: Record<string, number> = {
    ArrowLeft: position.value - 5, ArrowRight: position.value + 5,
    ArrowDown: position.value - 5, ArrowUp: position.value + 5,
    Home: 0, End: duration.value,
  }
  if (!(e.key in targets)) return
  e.preventDefault()
  if (!e.repeat && pointer === null) void commit(targets[e.key])
}
</script>

<template>
  <div v-if="duration > 0 && track.position_s != null"
    class="np-progress" :class="{ interactive, dragging: preview !== null }"
    :role="interactive ? 'slider' : 'progressbar'" :tabindex="interactive ? 0 : undefined"
    aria-label="Song position" :aria-valuemin="0" :aria-valuemax="duration"
    :aria-valuenow="Math.floor(position)" :aria-valuetext="clock(position) + ' of ' + clock(duration)"
    @pointerdown.stop="start" @pointermove.stop="move" @pointerup.stop="finish"
    @lostpointercapture="cancel" @pointercancel.stop="cancel"
    @touchstart.stop @touchmove.stop @touchend.stop @click.stop @contextmenu.prevent.stop
    @keydown.stop="onKey">
    <div ref="rail" class="np-rail">
      <div class="np-progress-fill" :style="{ width: position / duration * 100 + '%' }"></div>
    </div>
    <div class="np-times">
      <span v-if="failed" role="status">Seek failed</span>
      <template v-else>
        <span>{{ clock(position) }}</span><span>−{{ clock(duration - position) }}</span>
      </template>
    </div>
  </div>
</template>

<style scoped>
.np-progress {
  display: flex; flex-direction: column; justify-content: center; gap: 8px;
  width: 100%; min-width: 0; min-height: 44px; padding: 7px 7px 0; box-sizing: border-box;
  color: inherit; pointer-events: none; user-select: none; container-type: inline-size;
}
.interactive { cursor: pointer; pointer-events: auto; touch-action: none; -webkit-touch-callout: none; }
.interactive:focus-visible { outline: 2px solid currentColor; border-radius: 10px; }
.np-rail { width: 100%; height: 5px; background: #ffffff38; border-radius: 5px; }
.np-progress-fill { height: 100%; border-radius: inherit; position: relative; background: var(--ss-accent, #81f0d2); }
.interactive .np-progress-fill::after {
  content: ''; position: absolute; top: 50%; right: 0; width: 13px; height: 13px;
  border-radius: 50%; background: #fff; box-shadow: 0 1px 5px #0006;
  transform: translate(50%, -50%);
}
@media (prefers-reduced-motion: no-preference) {
  .interactive .np-progress-fill::after { transition: transform 140ms ease; }
}
.dragging .np-progress-fill::after { transform: translate(50%, -50%) scale(1.28); }
.np-times {
  display: flex; justify-content: space-between; font: 550 clamp(11px, 5cqw, 16px)/1.15 system-ui;
  font-variant-numeric: tabular-nums; letter-spacing: 0; text-shadow: 0 1px 3px #0007;
}
@container (max-width: 76px) { .np-times span + span { display: none; } }
</style>
