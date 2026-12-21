<template>
  <div
    ref="buttonRef"
    class="deck-button"
    :class="buttonClasses"
    :style="buttonStyle"
    :data-mark="watermarkGlyph"
    :data-command="mediaCommand"
    :data-latched="latched || undefined"
    :draggable="isEditMode"
    @click="handleClick"
    @contextmenu.prevent="handleRightClick"
    @dragstart="handleDragStart"
    @dragend="handleDragEnd"
    @pointerdown="handlePointerDown"
    @pointerup="handlePointerUp"
    @pointercancel="handlePointerUp"
  >
    <!-- Video background for video media (from resolved fill) -->
    <video
      v-if="resolvedVisual.fill.type === 'video' && resolvedVisual.fill.value"
      :src="resolvedVisual.fill.value"
      class="button-video-background"
      autoplay
      loop
      muted
      playsinline
    />
    <div v-if="isEditMode" class="edit-overlay">
      <button class="delete-btn" @click.stop="emit('delete', button.id)" title="Delete">
        <FontAwesomeIcon :icon="['fas', 'minus']" />
      </button>
      <div class="edit-overlay-actions">
        <button class="edit-btn" @click.stop="emit('edit', button)" title="Edit">
          <FontAwesomeIcon :icon="['fas', 'edit']" />
        </button>
        <button class="copy-btn" @click.stop="emit('copy', button)" title="Copy">
          <FontAwesomeIcon :icon="['fas', 'copy']" />
        </button>
      </div>
    </div>

    <div class="button-content" :style="buttonContentStyle">
      <!-- Individual Metric Displays -->
      <PerformanceMonitorButton
        v-if="isMetricActionType && getMetricFromActionType"
        :metrics="[getMetricFromActionType]"
        :refresh-interval="button.action?.config?.refresh_interval || 10"
        :custom-icon="button.icon"
        :custom-icon-type="button.icon_type || 'fontawesome'"
        :custom-media-url="button.media_url"
        :custom-media-type="button.media_type"
      />

      <!-- World Clock -->
      <TimeOptionsButton
        v-else-if="button.action?.type === 'time_world_clock'"
        time-option="world_time"
        :timezone="button.action?.config?.timezone || 'local'"
        :compact="compact"
        :font-size="button.action?.config?.font_size || 1.0"
        :icon-size="button.style?.iconSize || 32"
      />

      <!-- Timer / Stopwatch (DL-122): engine-backed face; the tap toggles
           via the normal press path, so this face is display-only. -->
      <TimerButtonFace
        v-else-if="button.action?.type === 'time_timer' || button.action?.type === 'time_stopwatch'"
        :button="button"
        :compact="compact"
        :font-size="button.action?.config?.font_size || 1.0"
      />

      <!-- Countdown -->
      <TimeOptionsButton
        v-else-if="button.action?.type === 'time_countdown'"
        time-option="countdown"
        :countdown-target="button.action?.config?.countdown_target"
        :compact="compact"
        :font-size="button.action?.config?.font_size || 1.0"
        :icon-size="button.style?.iconSize || 32"
      />

      <!-- Weather -->
      <WeatherQueryButton
        v-else-if="button.action?.type === 'weather'"
        :location="button.action?.config?.weather_location || 'auto'"
        :refresh-interval="button.action?.config?.refresh_interval || 15"
        :unit="button.action?.config?.temperature_unit || 'C'"
        :compact="compact"
        :icon-size="button.style?.iconSize || 32"
      />

      <!-- Calendar -->
      <CalendarButton
        v-else-if="button.action?.type === 'calendar'"
      />

      <!-- Slider: the whole face is a drag track -->
      <SliderButtonFace
        v-else-if="button.action?.type === 'slider'"
        :button="button"
        :compact="compact"
        :button-size="buttonSize"
      />

      <!-- Now Playing (DL-129): live SMTC track card; tap toggles play/pause. -->
      <NowPlayingButtonFace
        v-else-if="button.action?.type === 'now_playing'"
        :layout-edit="isEditMode"
        :compact="compact"
      />

      <div v-else-if="isFolderStyle || resolvedVisual.icon.type !== 'none' || (resolvedVisual.fill.type === 'image' && resolvedVisual.fill.value)" class="button-icon">
        <!-- Folder style: 2×2 mini-icon capsule peeking at the target page -->
        <template v-if="isFolderStyle">
          <span
            v-for="(cell, i) in folderCells"
            :key="i"
            class="folder-cell"
            :style="{ backgroundColor: cell.tint }"
          >
            <FontAwesomeIcon v-if="cell.fa" :icon="cell.fa" />
            <img v-else-if="cell.img" :src="cell.img" alt="" />
          </span>
        </template>
        <template v-else>
        <!-- Media (Video/GIF/Image) - Priority over icons -->
        <div v-if="resolvedVisual.fill.type === 'image' && resolvedVisual.fill.value" class="media-container">
          <img
            :src="resolvedVisual.fill.value"
            :style="mediaStyle"
            alt="Button media"
            class="media-element"
          />
        </div>

        <!-- FontAwesome Icon -->
        <FontAwesomeIcon
          v-else-if="resolvedVisual.icon.type === 'fontawesome'"
          :icon="Array.isArray(resolvedVisual.icon.value) ? resolvedVisual.icon.value : parseIcon(resolvedVisual.icon.value as string)"
          :style="iconStyle"
          :class="['fontawesome-icon', resolvedVisual.icon.loop !== 'none' ? `loop-${resolvedVisual.icon.loop}` : '']"
        />

        <!-- Custom Image Icon / Logo -->
        <img
          v-else-if="resolvedVisual.icon.type === 'custom' || resolvedVisual.icon.type === 'logo'"
          :src="Array.isArray(resolvedVisual.icon.value) ? resolvedVisual.icon.value[0] : resolvedVisual.icon.value"
          :style="iconStyle"
          alt="Button icon"
          :class="['custom-icon', resolvedVisual.icon.loop !== 'none' ? `loop-${resolvedVisual.icon.loop}` : '']"
        />
        </template>
      </div>

      <div v-if="resolvedVisual.label.text && showLabels && !isSpecialActionType" class="button-label" :style="labelStyle">
        {{ resolvedVisual.label.text }}
      </div>

      <div
        v-if="(rulePatch?.sublabel || liveState?.sublabel || resolvedVisual.label.secondary) && showLabels && !isSpecialActionType"
        class="button-secondary-label"
        :style="secondaryLabelStyle"
      >
        {{ rulePatch?.sublabel || liveState?.sublabel || resolvedVisual.label.secondary }}
      </div>
    </div>

    <!-- Live action state: a spinner while the action runs, a tick or cross
         when it finishes, and a persistent badge for widget buttons (a PR
         count, a CI result). Hidden in edit mode, where it would just be
         noise over the edit controls. -->
    <div
      v-if="liveState && liveState.status !== 'idle' && !isEditMode"
      class="button-state"
      :class="`is-${liveState.status}`"
      :title="liveState.message || ''"
    >
      <FontAwesomeIcon
        v-if="liveState.status === 'running'"
        :icon="['fas', 'spinner']"
        spin
      />
      <FontAwesomeIcon
        v-else-if="liveState.status === 'success' && !liveState.badge"
        :icon="['fas', 'check']"
      />
      <FontAwesomeIcon
        v-else-if="liveState.status === 'error'"
        :icon="['fas', 'triangle-exclamation']"
      />
    </div>

    <button
      v-if="liveState?.status === 'running' && dashboardStore.runningJobs?.[button.id] && !isEditMode"
      class="button-cancel"
      type="button"
      title="Cancel"
      aria-label="Cancel this action"
      @click.stop="dashboardStore.cancelButtonJob(button.id)"
      @pointerdown.stop
      @touchstart.stop
    >
      <FontAwesomeIcon :icon="['fas', 'xmark']" />
    </button>

    <div
      v-if="liveState?.badge && !isEditMode && button.action?.type !== 'slider'"
      class="button-badge"
      :class="`tone-${liveState.tone || 'normal'}`"
    >
      {{ liveState.badge }}
    </div>

    <!-- Folder style: accent count badge — how many buttons the target page holds -->
    <span v-if="folderBadgeCount !== null && !isEditMode" class="folder-badge">
      {{ folderBadgeCount }}
    </span>

    <div v-if="button.tooltip && !isEditMode && showTooltips" class="button-tooltip">
      {{ button.tooltip }}
    </div>

    <KeyHighlight v-if="button.layers?.highlight && !isPlaceholder"
      :highlight="button.layers.highlight" :animated="settingsStore.animationsEnabled && button.enabled" />
    <!-- A new press restarts the effect without accumulating nodes on rapid taps. -->
    <span v-if="pressCount && settingsStore.animationsEnabled" :key="pressCount" class="key-feedback" :class="{ 'btn-shimmer': motion === 'shimmer' }" :data-motion="motion" @animationend="pressCount = 0" aria-hidden="true" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, inject } from 'vue'
import { mobileTileMotion, mobileTileLook, tileFinish } from '@/utils/tileLook'
import type { Button } from '@/types'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { useDoubleTap, useLongPress } from '@/composables/useGestures'
import { resolveBrandTint } from '@/utils/brandTint'
import { resolveButtonVisual, resolveButtonBrandTint } from '@/utils/buttonVisual'
import { vibrate } from '@/utils/haptics'
import { usePressFeedback } from '@/composables/usePressFeedback'
import PerformanceMonitorButton from './PerformanceMonitorButton.vue'
import SliderButtonFace from './SliderButtonFace.vue'
import TimerButtonFace from './TimerButtonFace.vue'
import KeyHighlight from './KeyHighlight.vue'
import NowPlayingButtonFace from './NowPlayingButtonFace.vue'
import TimeOptionsButton from './TimeOptionsButton.vue'
import WeatherQueryButton from './WeatherQueryButton.vue'
import CalendarButton from './CalendarButton.vue'
import { motionForFinish, pressMotion } from '@/utils/keyMotion'
import conditionalState from '@/services/conditionalState'
import { evaluateRules } from '@/services/buttonRules'
import timerButtons from '@/services/timerButtons'
import { useActionCatalogStore } from '@/stores/actionCatalog'
import { useButtonStateStore } from '@/stores/buttonState'
import { useDashboardStore } from '@/stores/dashboard'
import { useSettingsStore } from '@/stores/settings'

interface Props {
  button: Button
  isPlaceholder?: boolean
  isEditMode?: boolean
  showLabels?: boolean
  showTooltips?: boolean
  compact?: boolean
  buttonSize?: number
  gridIndex?: number
}

const props = withDefaults(defineProps<Props>(), {
  isPlaceholder: false,
  isEditMode: false,
  showLabels: true,
  showTooltips: true,
  compact: false,
  buttonSize: 1.0,
  gridIndex: 0
})

const buttonStateStore = useButtonStateStore()
const actionCatalogStore = useActionCatalogStore()
const dashboardStore = useDashboardStore()
const settingsStore = useSettingsStore()
const liveState = computed(() => buttonStateStore.states[props.button.id])

const emit = defineEmits<{
  click: [button: Button]
  press: [button: Button]
  release: [button: Button]
  edit: [button: Button]
  copy: [button: Button]
  delete: [buttonId: string]
  move: [buttonId: string, newPosition: { row: number; col: number }]
  doubleTap: [button: Button]
  longPress: [button: Button, pointerType?: string]
}>()

const buttonRef = ref<HTMLElement | null>(null)

useDoubleTap(buttonRef, {
  onDoubleTap: () => {
    if (props.isEditMode && props.button.action) {
      emit('click', props.button) // Double tap executes action in edit mode
    }
  }
})

// Edit-mode touch drag: HTML5 drag never fires on touchscreens, so the grab
// gesture is this emit — DeckGrid turns it into startTouchDrag. It must fire
// both ways a user grabs: hold 500ms (long-press path below) or press-and-move
// >12px (handleEditModeMove — dragging immediately is the natural instinct,
// and cancelling the gesture on early movement reads as "touch doesn't work").
let downTarget: EventTarget | null = null
let downPos: { x: number; y: number } | null = null
let downPointerType: string | null = null
let grabEmitted = false

const overlayControlSelector = '.edit-overlay-actions button, .delete-btn'

function emitGrab() {
  if (grabEmitted) return
  // Long-pressing an overlay control (delete/edit/copy) is not a drag grab.
  if ((downTarget as HTMLElement | null)?.closest?.(overlayControlSelector)) return
  grabEmitted = true
  // pointerType rides along so DeckGrid can skip the touch-ghost path for
  // mice — they already reorder via native HTML5 drag, and the ghost's
  // touchmove/touchend cleanup can never fire for a mouse.
  emit('longPress', props.button, downPointerType ?? undefined)
}

useLongPress(buttonRef, {
  onLongPress: emitGrab
})

function handleEditModeMove(event: PointerEvent) {
  if (!downPos || !event.isPrimary || grabEmitted) return
  if (event.pointerType === 'mouse') return // mice reorder via HTML5 drag
  const dx = Math.abs(event.clientX - downPos.x)
  const dy = Math.abs(event.clientY - downPos.y)
  if (dx > 12 || dy > 12) emitGrab()
}

function endEditModeGrab() {
  downPos = null
  downPointerType = null
  window.removeEventListener('pointermove', handleEditModeMove)
  window.removeEventListener('pointerup', endEditModeGrab)
  window.removeEventListener('pointercancel', endEditModeGrab)
}

// Check if this is a special action type that renders its own content
const isSpecialActionType = computed(() => {
  const type = props.button.action?.type
  return type?.startsWith('metric_') || type?.startsWith('time_') || type === 'weather' || type === 'slider' || type === 'now_playing'
})

// Check if this is a metric action type
const isMetricActionType = computed(() => {
  return props.button.action?.type?.startsWith('metric_')
})

// Convert action type to metric name
const getMetricFromActionType = computed(() => {
  const type = props.button.action?.type
  if (!type || !type.startsWith('metric_')) return ''

  const metricMap: Record<string, string> = {
    'metric_memory': 'memory',
    'metric_cpu_usage': 'cpu_usage',
    'metric_cpu_temperature': 'cpu_temperature',
    'metric_cpu_frequency': 'cpu_frequency',
    'metric_cpu_power': 'cpu_package_power',
    'metric_internet_speed': 'internet_speed',
    'metric_harddisk': 'harddisk',
    'metric_gpu_temperature': 'gpu_temperature',
    'metric_gpu_frequency': 'gpu_core_frequency',
    'metric_gpu_usage': 'gpu_core_usage',
    'metric_gpu_memory_freq': 'gpu_memory_frequency',
    'metric_gpu_memory_usage': 'gpu_memory_usage',
  }

  return metricMap[type] || ''
})

const { playPressSound } = usePressFeedback()

/**
 * Conditional-style rules (DL-122): first matching rule wins, evaluated
 * against the shared conditionalState feed plus this button's own timer
 * state. No rules → null → the stock face renders untouched.
 */
const rulePatch = computed(() => {
  const rules = props.button.rules
  if (!rules?.length) return null
  return evaluateRules(rules, {
    ...conditionalState,
    timer: { running: timerButtons.isRunning(props.button.id) }
  })
})

/**
 * Toggle buttons render their current side: side 1 ("on" ran last) applies the
 * configured on-icon/on-color/on-label; side 0 the off- set. The backend owns
 * the state — this only paints what `buttonStateStore` already recorded.
 */
const mobileLook = inject(mobileTileLook, null)
const localFinish = computed(() => {
  if (!mobileLook || props.isEditMode || props.isPlaceholder) return
  return tileFinish(mobileLook.value, props.button.action)
})
const resolvedVisual = computed(() => {
  const vis = resolveButtonVisual(props.button)
  if (localFinish.value) vis.effect.type = localFinish.value
  const cfg = props.button.action?.config
  let out = vis

  if (props.button.action?.type === 'toggle' && cfg) {
    const on = liveState.value?.toggleSide === 1
    const icon = on ? cfg.on_icon : cfg.off_icon
    const color = on ? cfg.on_color : cfg.off_color
    const stateLabel = on ? cfg.on_label : cfg.off_label

    out = {
      ...vis,
      icon: icon
        ? { ...vis.icon, type: 'fontawesome' as const, value: icon }
        : vis.icon,
      fill: color ? { type: 'solid' as const, value: color } : vis.fill,
      label: stateLabel
        ? { ...vis.label, secondary: stateLabel }
        : vis.label,
    }
  }

  // DL-128: Play/Stop is a state-split transport — the face follows the
  // live SMTC feed so it always shows what the press will do.
  if (props.button.action?.type === 'cross_platform' &&
      cfg?.action === 'media_play_stop') {
    const playing = conditionalState.nowPlaying.playing
    out = {
      ...out,
      icon: { ...out.icon, type: 'fontawesome' as const, value: playing ? ['fas', 'stop'] : ['fas', 'play'] },
      label: { ...out.label, secondary: playing ? 'Stop' : 'Play' },
    }
  }

  if (mediaCommand.value === 'volume_mute' && conditionalState.volume.seen && !out.label.secondary) {
    out = {
      ...out,
      label: { ...out.label, secondary: conditionalState.volume.muted ? 'Muted' : 'Sound on' }
    }
  }

  // A rule's icon override beats even the toggle's per-side icon — the
  // rule is the more specific, state-driven user config.
  const iconOverride = rulePatch.value?.icon
  if (iconOverride) {
    out = {
      ...out,
      icon: { ...out.icon, type: 'fontawesome' as const, value: iconOverride }
    }
  }
  return out
})

const isHoldAction = computed(() => {
  const type = props.button.action?.type
  return !!type && actionCatalogStore.byActionType[type]?.press === 'hold'
})

// DL-147: keys that act on pointerdown and/or release own their touch outright
// (touch-action: none). Otherwise the browser claims a drifting finger as a
// pan inside the scene-swipe area, sends pointercancel and cuts a hold-to-talk
// off mid-sentence.
const ownsTouch = computed(() => {
  const action = props.button.action
  if (!action || action.type === 'slider') return false
  return action.trigger === 'press' || !!action.release_action || isHoldAction.value
})

const mediaCommand = computed(() => props.button.action?.type === 'cross_platform'
  ? props.button.action.config?.action : undefined)

const latched = computed(() => {
  if (mediaCommand.value === 'volume_mute') return conditionalState.volume.muted
  if (mediaCommand.value === 'media_play_stop') return conditionalState.nowPlaying.playing
  return liveState.value?.toggleSide === 1
})

const localMotion = inject(mobileTileMotion, null)
const motion = computed(() => motionForFinish(
  localMotion?.value ?? (localFinish.value ? 'none' : pressMotion(props.button)), resolvedVisual.value.effect.type
))

const buttonClasses = computed(() => {
  const vis = resolvedVisual.value

  return {
    'shape-rectangle': props.button.shape === 'rectangle',
    'shape-rounded': props.button.shape === 'rounded',
    'shape-circle': props.button.shape === 'circle',
    'shape-hexagon': props.button.shape === 'hexagon',
    'shape-diamond': props.button.shape === 'diamond',
    'shape-octagon': props.button.shape === 'octagon',
    'is-placeholder': props.isPlaceholder,
    'edit-mode': props.isEditMode,
    'has-action': !!props.button.action,
    'is-slider': props.button.action?.type === 'slider',
    'motion-off': !settingsStore.animationsEnabled,
    'deck-button-none': vis.effect.type === 'none',
    'is-hold': ownsTouch.value && !props.isEditMode,
    'disabled': !props.button.enabled,
    'deck-button-enhanced': props.button.style?.enhanced,

    // Effects from resolvedVisual
    'deck-button-glass': vis.effect.type === 'glass',
    'deck-button-neumorphism': vis.effect.type === 'neumorphism',
    'deck-button-gradient': vis.effect.type === 'gradient',
    'deck-button-glow': vis.effect.type === 'glow',
    'deck-button-neon': vis.effect.type === 'neon',
    'deck-button-metallic': vis.effect.type === 'metallic',
    'deck-button-liquid': vis.effect.type === 'liquid',
    'deck-button-holographic': vis.effect.type === 'holographic',
    'deck-button-shadow': vis.effect.type === 'shadow',
    'deck-button-emissive': vis.effect.type === 'emissive',

    // New CSS Effects
    'deck-button-fire': vis.effect.type === 'fire',
    'deck-button-plasma': vis.effect.type === 'plasma',
    'deck-button-particles': vis.effect.type === 'particles',
    'deck-button-aurora': vis.effect.type === 'aurora',
    'deck-button-scanline': vis.effect.type === 'scanline',
    'deck-button-rain': vis.effect.type === 'rain',
    'deck-button-glowglass': vis.effect.type === 'glowglass',
    'deck-button-gem': vis.effect.type === 'gem',
    'deck-button-neonrim': vis.effect.type === 'neonrim',
    'deck-button-watermark': vis.effect.type === 'watermark',
    'deck-button-deckkey': vis.effect.type === 'deckkey',
    'deck-button-statuskey': vis.effect.type === 'statuskey',
    'deck-button-fullart': vis.effect.type === 'fullart',
    'deck-button-folder': vis.effect.type === 'folder',
    'deck-button-sunset': vis.effect.type === 'sunset',
    'deck-button-ocean': vis.effect.type === 'ocean',
    'deck-button-candy': vis.effect.type === 'candy',
    'deck-button-terminal': vis.effect.type === 'terminal',
    'deck-button-midnight': vis.effect.type === 'midnight',
    'deck-button-paper': vis.effect.type === 'paper',
    'deck-button-outline': vis.effect.type === 'outline',

    'deck-button-orbit': vis.effect.type === 'orbit',
    'deck-button-prism': vis.effect.type === 'prism',
    'deck-button-carbon': vis.effect.type === 'carbon',
    'press-still': motion.value === 'quiet',

    // Conditional-style rule patch (DL-122): ring tint + dim.
    'rule-tone-warning': rulePatch.value?.tone === 'warning',
    'rule-tone-critical': rulePatch.value?.tone === 'critical',
    'rule-tone-success': rulePatch.value?.tone === 'success',
    'rule-tone-accent': rulePatch.value?.tone === 'accent',
    'rule-dim': !!rulePatch.value?.dim
  }
})

const buttonStyle = computed(() => {
  const { position = { row: 0, col: 0 }, size = { rows: 1, cols: 1 }, style } = props.button
  const vis = resolvedVisual.value

  const baseStyle: Record<string, string | number | undefined> = {
    gridRow: `${position.row + 1} / span ${size.rows}`,
    gridColumn: `${position.col + 1} / span ${size.cols}`,
    // --deck-btn-opacity comes from Settings -> Button transparency and lets
    // a dashboard background animation show through; the per-button opacity
    // set in the Button Editor multiplies on top.
    opacity: `calc(var(--deck-btn-opacity, 1) * ${style?.opacity || 1})`,
    fontSize: style?.fontSize ? `${style.fontSize}px` : '0.875rem',
    // Background image for visual image fill
    backgroundImage: (vis.fill.type === 'image' && vis.fill.value)
      ? `url(${vis.fill.value})` : undefined,
    backgroundSize: vis.fill.type === 'image' ? 'cover' : undefined,
    backgroundPosition: vis.fill.type === 'image' ? 'center' : undefined,
    backgroundRepeat: vis.fill.type === 'image' ? 'no-repeat' : undefined
  }

  // Button Size resizes the button BOX itself, not just its contents: below
  // 1x the box shrinks inside its grid area (place-self keeps it centred);
  // above 1x it may grow up to +10% — absorbed by the 12px grid gap. Icon and
  // label keep scaling by the combined `buttonSize` prop (slider × touch-mode
  // multiplier) in iconStyle/labelStyle, so their net size is unchanged. The
  // box deliberately tracks the RAW slider (settingsStore.buttonSize): the
  // touch-mode multiplier is meant for content, and at ×2 would otherwise
  // overflow every button into its neighbours permanently. width/height % on
  // a grid item resolve against its grid area; the 60px min-w/h still floors
  // the result. A transform was avoided — it would fight the :active press
  // scale and the wiggle/pulse keyframe animations.
  const sizeScale = settingsStore.buttonSize || 1
  const boxScale = sizeScale <= 1 ? Math.max(sizeScale, 0.5) : Math.min(sizeScale, 1.1)
  if (boxScale !== 1) {
    baseStyle.width = `${Math.round(boxScale * 1000) / 10}%`
    baseStyle.height = `${Math.round(boxScale * 1000) / 10}%`
    baseStyle.placeSelf = 'center'
  }

  // Resolve and set --btn-brand custom property
  const brandTint = resolveButtonBrandTint(props.button)
  if (brandTint !== undefined) {
    baseStyle['--btn-brand'] = brandTint
  }

  if (vis.fill.type === 'gradient' && vis.fill.value) {
    return {
      ...baseStyle,
      background: vis.fill.value,
      color: style?.textColor || '#ffffff'
    }
  } else if (vis.fill.type === 'solid' && vis.fill.value) {
    return {
      ...baseStyle,
      backgroundColor: vis.fill.value,
      color: style?.textColor || 'var(--color-text)',
      borderColor: style?.borderColor || 'var(--color-border)',
      borderWidth: style?.borderWidth ? `${style.borderWidth}px` : '2px'
    }
  } else if (vis.fill.type === 'tint') {
    return {
      ...baseStyle,
      backgroundColor: brandTint || 'var(--color-primary)',
      color: style?.textColor || '#ffffff',
      borderColor: style?.borderColor || 'var(--color-border)',
      borderWidth: style?.borderWidth ? `${style.borderWidth}px` : '2px'
    }
  }

  // Apply enhanced styling based on effect type
  if (vis.effect.type === 'glass') {
    // Glass effect styles are handled by CSS classes
    return {
      ...baseStyle,
      color: style?.textColor || 'rgba(255, 255, 255, 0.9)'
    }
  } else if (vis.effect.type === 'neumorphism') {
    // Neumorphism styles are handled by CSS classes
    return {
      ...baseStyle,
      color: style?.textColor || 'var(--color-text)'
    }
  } else if (vis.effect.type === 'gradient') {
    // Custom gradient or default
    const gradient = style?.gradient || 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
    return {
      ...baseStyle,
      background: gradient,
      color: style?.textColor || '#ffffff'
    }
  } else if (vis.effect.type === 'glow') {
    return {
      ...baseStyle,
      backgroundColor: style?.backgroundColor || 'var(--color-primary)',
      color: style?.textColor || '#ffffff',
      borderColor: 'transparent'
    }
  } else if (
    vis.effect.type === 'glowglass' ||
    vis.effect.type === 'gem' ||
    vis.effect.type === 'neonrim' ||
    vis.effect.type === 'watermark' ||
    vis.effect.type === 'deckkey' ||
    vis.effect.type === 'statuskey' ||
    vis.effect.type === 'fullart' ||
    vis.effect.type === 'folder'
  ) {
    // Rich card styles: the CSS classes own background/border/shadow so the
    // brand-parametric gradients stay intact.
    return {
      ...baseStyle,
      color: style?.textColor || '#eef2fa'
    }
  } else {
    // Default styling
    return {
      ...baseStyle,
      backgroundColor: style?.backgroundColor || 'var(--color-surface)',
      color: style?.textColor || 'var(--color-text)',
      borderColor: style?.borderColor || 'var(--color-border)',
      borderWidth: style?.borderWidth ? `${style.borderWidth}px` : '2px'
    }
  }
})

// Ghost watermark glyph behind gem/watermark cards — the label's initial, or
// a middot when the button shows no text at all.
const watermarkGlyph = computed(() => {
  const vis = resolvedVisual.value
  const src = vis.label.text || ''
  return src ? src.charAt(0).toUpperCase() : '•'
})

const iconStyle = computed(() => {
  const vis = resolvedVisual.value
  // Scale icon size with buttonSize prop so label always has room.
  // Full-art keys (Buttons-Deck mockup) show a giant bare glyph — ~2.1x.
  const baseSize = (vis.icon.size || 32) * (vis.effect.type === 'fullart' ? 2.1 : 1)
  const scale = props.buttonSize || 1.0
  // Image icons (website favicons, preset logos) read much smaller than a
  // glyph at the same px size — most ship as 32px sources with transparent
  // padding. Clamp them to the 64px icon tile's interior: 44px floor so they
  // read as a proper logo, 56px cap so they never burst out of the tile.
  const isImageIcon = vis.icon.type === 'custom' || vis.icon.type === 'logo'
  // When label is shown, cap icon at 75% of scaled size to leave room for it —
  // except fullart, whose label is a bottom overlay that takes no flow space.
  const hasLabel = !!(vis.label.text && props.showLabels) && vis.effect.type !== 'fullart'
  const size = isImageIcon
    ? Math.min(Math.max(Math.round(baseSize * scale), 44), 56)
    : (hasLabel ? Math.round(baseSize * scale * 0.75) : Math.round(baseSize * scale))

  const styleObj: Record<string, string | number | undefined> = {
    width: `${size}px`,
    height: `${size}px`,
    fontSize: `${size}px`
  }

  if (vis.icon.loop && vis.icon.loop !== 'none') {
    styleObj.animationDelay = `${(props.gridIndex * 137) % 1900}ms`
  }

  return styleObj
})

const mediaStyle = computed(() => {
  const vis = resolvedVisual.value
  const baseSize = props.button.style?.iconSize || 32
  const scale = props.buttonSize || 1.0
  const hasLabel = !!(vis.label.text && props.showLabels)
  const size = hasLabel ? Math.round(baseSize * scale * 0.75) : Math.round(baseSize * scale)

  const styleObj: Record<string, string | number | undefined> = {
    width: `${size}px`,
    height: `${size}px`
  }

  if (vis.icon.loop && vis.icon.loop !== 'none') {
    styleObj.animationDelay = `${(props.gridIndex * 137) % 1900}ms`
  }

  return styleObj
})

const labelStyle = computed(() => {
  const baseFontSize = props.button.style?.fontSize || 14
  const scale = props.buttonSize || 1.0
  const size = Math.max(10, Math.round(baseFontSize * scale))
  return {
    fontSize: `${size}px`
  }
})

const secondaryLabelStyle = computed(() => {
  const baseFontSize = props.button.style?.fontSize || 14
  const scale = props.buttonSize || 1.0
  const size = Math.max(9, Math.round(baseFontSize * scale * 0.75))
  return {
    fontSize: `${size}px`
  }
})

// Folder style (M. Folder key): the icon capsule becomes a 2×2 "peek" grid.
// For goto_page buttons the cells show the target page's first enabled
// buttons (real folder contents, Stream-Deck-style); other actions fall back
// to the button's own icon in the first cell. Remaining cells render empty.
const isFolderStyle = computed(() => resolvedVisual.value.effect.type === 'folder')

const folderTargetPage = computed(() => {
  if (props.button.action?.type !== 'goto_page') return null
  const requested = Number(props.button.action.config?.page ?? 0)
  const pages = dashboardStore.currentScene?.pages ?? []
  return pages[Math.round(requested) - 1] ?? null
})

interface FolderCell {
  fa?: string[]
  img?: string
  tint?: string
}

const folderCells = computed<FolderCell[]>(() => {
  const kids = (folderTargetPage.value?.buttons ?? [])
    .filter(b => b.enabled && b.id !== props.button.id)

  const cells: FolderCell[] = kids.slice(0, 4).map(kid => {
    const v = resolveButtonVisual(kid)
    const cell: FolderCell = {
      tint: resolveButtonBrandTint(kid) || kid.style?.backgroundColor || undefined
    }
    if (v.icon.type === 'fontawesome' && v.icon.value) {
      cell.fa = Array.isArray(v.icon.value) ? v.icon.value : parseIcon(v.icon.value as string)
    } else if (v.icon.value) {
      cell.img = (Array.isArray(v.icon.value) ? v.icon.value[0] : v.icon.value) as string
    }
    return cell
  })

  if (cells.length === 0) {
    const vis = resolvedVisual.value
    const own: FolderCell = { tint: resolveButtonBrandTint(props.button) }
    if (vis.icon.type === 'fontawesome' && vis.icon.value) {
      own.fa = Array.isArray(vis.icon.value) ? vis.icon.value : parseIcon(vis.icon.value as string)
    } else if ((vis.icon.type === 'custom' || vis.icon.type === 'logo' || vis.icon.type === 'gif') && vis.icon.value) {
      own.img = (Array.isArray(vis.icon.value) ? vis.icon.value[0] : vis.icon.value) as string
    }
    cells.push(own)
  }

  while (cells.length < 4) cells.push({})
  return cells.slice(0, 4)
})

// Count badge (top-right accent circle) — the target page's enabled buttons.
const folderBadgeCount = computed(() => {
  if (!isFolderStyle.value || !folderTargetPage.value) return null
  return (folderTargetPage.value.buttons ?? []).filter(b => b.enabled).length
})

const buttonContentStyle = computed(() => {
  const style = props.button.style
  if (style?.innerBackgroundColor) {
    return {
      backgroundColor: style.innerBackgroundColor
    }
  }
  return {}
})

function parseIcon(iconString: string) {
  if (!iconString) return ['fas', 'question']
  // Format: "fas fa-home" or "fab fa-twitter"
  const parts = iconString.split(' ')
  if (parts.length === 2) {
    return [parts[0], parts[1].replace('fa-', '')]
  }
  return ['fas', 'question']
}

// On-press vs on-release: 'release' (default) dispatches on click, matching a
// normal button. 'press' or a configured release_action dispatches on
// pointerdown — push-to-talk style — and release_action then fires on up.
let pressFiredOnDown = false
let releasePending = false

function handlePointerDown(event: PointerEvent) {
  downTarget = event.target
  downPointerType = event.pointerType
  if (props.isEditMode) {
    // Watch the whole window: the finger travels off the button during a drag,
    // and setPointerCapture would retarget click events and break the
    // delete/edit/copy overlay buttons.
    downPos = { x: event.clientX, y: event.clientY }
    grabEmitted = false
    window.addEventListener('pointermove', handleEditModeMove, { passive: true })
    window.addEventListener('pointerup', endEditModeGrab, { once: true })
    window.addEventListener('pointercancel', endEditModeGrab, { once: true })
    return
  }
  if (!props.button.enabled || props.isPlaceholder) return
  const action = props.button.action
  if (!action || action.type === 'slider') return // slider owns its pointer lifecycle

  vibrate(50)
  playPressSound()
  replayFeedback()

  // A hold action (catalog press:'hold') is push-to-talk without a configured
  // release_action: down starts it, up stops it.
  const isHold = isHoldAction.value
  if (action.trigger === 'press' || action.release_action || isHold) {
    pressFiredOnDown = true
    emit('press', props.button)
  }
  if (action.release_action || isHold) {
    releasePending = true
    // Capture so a finger sliding off still delivers pointerup — PTT must
    // never wedge in the "held" state.
    try {
      buttonRef.value?.setPointerCapture(event.pointerId)
    } catch { /* capture unsupported — up may be missed */ }
  }
}

function handlePointerUp() {
  if (releasePending) {
    releasePending = false
    emit('release', props.button)
  }
}

function handleClick() {
  if (!props.isEditMode && props.button.enabled) {
    // pointerdown already dispatched — swallow the trailing click.
    if (pressFiredOnDown) {
      pressFiredOnDown = false
      return
    }
    emit('click', props.button)
  }
}

function handleRightClick() {
  // DL-147: only a real mouse right-click opens the editor. On touch the
  // browser fires `contextmenu` for a long-press — mid-hold on a push-to-talk
  // key that would pop the editor open (and phones are not editors, DL-061).
  if (!props.isEditMode && downPointerType === 'mouse') {
    emit('edit', props.button)
  }
}

function handleDragStart(event: DragEvent) {
  if (!props.isEditMode) return

  if (event.dataTransfer) {
    event.dataTransfer.setData('application/vdock-button', JSON.stringify(props.button))
    event.dataTransfer.effectAllowed = 'copyMove' // Allow both copy and move
      }
}

function handleDragEnd() {
  // Clean up any drag state if needed
}

const pressCount = ref(0)
function replayFeedback() {
  if (settingsStore.animationsEnabled && motion.value !== 'quiet') pressCount.value++
  else pressCount.value = 0
}
function replayPreview() {
  replayFeedback()
  const glyph = buttonRef.value?.querySelector('.button-icon [class*="loop-"]')
  for (const animation of glyph?.getAnimations?.() ?? []) animation.currentTime = 0
}
defineExpose({ replayFeedback, replayPreview })
</script>

<style scoped>
.deck-button {
  /* iOS: no callout / magnifier when a key is held. */
  -webkit-touch-callout: none;
  --btn-bg: rgba(20, 16, 50, 0.4);
  --btn-radius: 24px;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: var(--btn-radius);
  background-color: var(--btn-bg);
  cursor: pointer;
  transition: border-color 140ms ease, box-shadow 140ms ease;
  overflow: hidden;
  user-select: none;
  min-width: 60px;
  min-height: 60px;
  outline: none;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.18),
    0 10px 24px rgba(8, 6, 30, 0.28);
  /* Lets the label react to the real rendered button height (below). */
  container-type: size;
}

/* Touch sizing is bounded by the cell even for a large merged key. */
html:is(.device-phone, .device-tablet, .device-panel) .deck-button:not(.is-placeholder) {
  min-width: min(100%, 48px);
  min-height: min(100%, 60px);
  max-width: 100%;
  max-height: 100%;
  -webkit-tap-highlight-color: transparent;
}

/* Hold / press-on-down keys keep their finger: no browser pan, no pointercancel. */
.deck-button.is-hold {
  touch-action: none;
}

/* Hover state */
.deck-button:not(.edit-mode):not(.is-placeholder):not(.disabled):hover {
  border-color: rgba(255, 255, 255, 0.3);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.22),
    0 14px 30px rgba(8, 6, 30, 0.36);
}

/* Press state */
.deck-button:not(.edit-mode):not(.is-placeholder):not(.disabled):active {
  filter: brightness(0.9);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.12),
    0 6px 16px rgba(8, 6, 30, 0.3);
}

.deck-button[draggable="true"] {
  cursor: grab;
}

.deck-button[draggable="true"]:active {
  cursor: grabbing;
}

.deck-button.shape-rectangle {
  border-radius: 14px;
}

.deck-button.shape-rounded {
  border-radius: 24px;
}

.deck-button.shape-circle {
  border-radius: var(--radius-full);
}

.deck-button.is-placeholder {
  border: 2px dashed rgba(255, 255, 255, 0.34);
  background: rgba(255, 255, 255, 0.05) !important;
  cursor: default;
  box-shadow: none;
}

.deck-button.is-placeholder .button-content {
  mask-image: none;
  -webkit-mask-image: none;
}

.deck-button.is-placeholder .button-content::before,
.deck-button.is-placeholder .button-content::after {
  display: none;
}

/* Edit affordances — always visible in edit mode (touchscreens have no
   hover): a red minus badge top-left deletes, two glass circles top-right
   edit and copy. The overlay itself is click-through so dragging the card
   still works. */
.edit-overlay {
  position: absolute;
  inset: 0;
  background: rgba(10, 8, 30, 0.12);
  pointer-events: none;
  z-index: 10;
}

.edit-overlay-actions {
  position: absolute;
  top: 8px;
  right: 8px;
  display: flex;
  gap: 8px;
}

.edit-btn,
.copy-btn,
.delete-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  cursor: pointer;
  pointer-events: auto;
  transition: transform var(--transition-fast), background var(--transition-fast);
  touch-action: manipulation;
}

.edit-btn,
.copy-btn {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.16);
  border: 1px solid rgba(255, 255, 255, 0.25);
  color: #fff;
  font-size: 0.95rem;
}

.delete-btn {
  position: absolute;
  top: 8px;
  left: 8px;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: #e5484d;
  border: 3px solid #fff;
  color: #fff;
  font-size: 1rem;
  box-shadow: 0 2px 8px rgba(8, 6, 30, 0.4);
}

/* DL-147: finger-sized chips on tablets, stacked so the pair never reaches the
   delete badge on the top-left of a 96px key. */
html.device-tablet .edit-overlay-actions {
  flex-direction: column;
}

html.device-tablet .edit-btn,
html.device-tablet .copy-btn {
  width: 44px;
  height: 44px;
}

.edit-btn:hover,
.copy-btn:hover {
  background: rgba(255, 255, 255, 0.28);
  transform: scale(1.1);
}

.delete-btn:hover {
  background: #f2575c;
  transform: scale(1.1);
}

.button-video-background {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  z-index: 0;
  border-radius: inherit;
}

.button-content {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  text-align: center;
  width: 100%;
  height: 100%;
  border-radius: inherit;
  overflow: hidden;
  padding: 12px 8px;
  box-sizing: border-box;
  color: #eef2fa;
  font-weight: 500;
  transition: transform 120ms ease-out;
}

@media (prefers-reduced-motion: no-preference) {
  .deck-button:not(.edit-mode, .is-placeholder, .disabled, .press-still, .motion-off, .is-slider):active .button-content {
    transform: translateY(2px);
    transition-duration: 75ms;
  }

  .deck-button[data-command="media_previous"] { --press-x: -4px; }
  .deck-button[data-command="media_next"] { --press-x: 4px; }
  .deck-button[data-command="volume_up"] { --press-y: -3px; }
  .deck-button[data-command="volume_down"] { --press-y: 3px; }

  .deck-button:not(.edit-mode, .is-placeholder, .disabled, .press-still, .motion-off):active .button-icon {
    translate: var(--press-x, 0) var(--press-y, 0);
  }

  .button-icon { transition: translate 90ms ease-out; }
}

.deck-button.is-hold:active .button-content,
.deck-button[data-latched] .button-content {
  outline: 2px solid var(--key-accent, #b9dfab);
  outline-offset: -3px;
}

.deck-button[data-command="volume_mute"] { --key-accent: #ffca98; }
.deck-button[data-command="media_play_stop"] { --key-accent: #d4e9a9; }
.deck-button:is([data-command="volume_up"], [data-command="volume_down"]) { --key-accent: #aee1c5; }
.deck-button:is([data-command="media_next"], [data-command="media_previous"]) { --key-accent: #bbd5fa; }

.deck-button:is(.deck-button-glass, .deck-button-statuskey, .deck-button-deckkey, .deck-button-ocean) .button-icon {
  color: var(--key-accent, var(--btn-brand, #e4ebf4));
}

.deck-button.is-slider > .button-content {
  padding: 0 !important;
}

.deck-button.is-slider .button-content::after {
  display: none;
}

/* Special action types that render full content */
.button-content > .performance-monitor,
.button-content > .time-options,
.button-content > .timer-face,
.button-content > .weather-query {
  width: 100%;
  height: 100%;
  pointer-events: auto;
}

.button-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: var(--spacing-xs);
}

/* Icon tile — the mockup wraps glyph icons in a 64px rounded tile tinted by
   the button's brand color. Media fills skip the tile so images/videos can
   use their full size. */
.button-icon:has(.fontawesome-icon):not(:has(.media-container)),
.button-icon:has(.custom-icon):not(:has(.media-container)) {
  min-width: 64px;
  min-height: 64px;
  padding: 8px;
  border-radius: 18px;
  background: color-mix(in srgb, var(--btn-brand, #4aa3ff) 18%, transparent);
  border: 1px solid color-mix(in srgb, var(--btn-brand, #4aa3ff) 32%, rgba(255, 255, 255, 0.1));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 4px 10px rgba(8, 6, 30, 0.2);
}

.button-icon img,
.button-icon video {
  object-fit: contain;
  border-radius: var(--radius-sm);
}

/* The transport glyph is the control. Keep custom images and logo tiles intact. */
.deck-button:is([data-command^="media_"], [data-command^="volume_"]) .button-content .button-icon:has(.fontawesome-icon) {
  background: transparent;
  border: 0;
  box-shadow: none;
  padding: 0;
  min-width: 0;
  min-height: 0;
}
.deck-button:is([data-command^="media_"], [data-command^="volume_"]) .fontawesome-icon {
  --glyph-size: clamp(min(30cqw, 28cqh), 1.35em, min(50cqw, 40cqh));
  width: var(--glyph-size) !important;
  height: var(--glyph-size) !important;
  filter: drop-shadow(0 2px 3px #08182055);
}

.fontawesome-icon {
  z-index: 2;
  position: relative;
}

.custom-icon {
  z-index: 2;
  position: relative;
}

.media-container {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}

.media-element {
  object-fit: cover;
  border-radius: var(--radius-sm);
  z-index: 1;
}

/* When both icon and media are present, overlay them */
.button-icon:has(.fontawesome-icon):has(.media-container) {
  position: relative;
}

.button-icon:has(.fontawesome-icon):has(.media-container) .fontawesome-icon {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 3;
  background-color: rgba(0, 0, 0, 0.7);
  padding: 2px;
  border-radius: var(--radius-sm);
}

.button-icon:has(.fontawesome-icon):has(.media-container) .media-element {
  opacity: 0.8;
}

.button-label {
  font-weight: 620;
  word-wrap: break-word;
  overflow-wrap: break-word;
  max-width: 100%;
  width: 100%;
  text-align: center;
  position: relative;
  z-index: 2;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);
  line-height: 1.2;
  flex-shrink: 0;
  /* Clamp at two lines so long labels end with an ellipsis instead of
     clipping mid-glyph against the card edge. */
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  /* Ensure label is always visible — never hidden */
  opacity: 1 !important;
  visibility: visible !important;
}

/* Short buttons can't fit an icon capsule plus a wrapped two-line label
   (tablet touch mode scales labels ~1.4x) — drop to a single ellipsized
   line instead of clipping the second line mid-glyph at the card edge.
   Must come after .button-label so equal specificity resolves in order. */
@container (max-height: 115px) {
  .button-label {
    -webkit-line-clamp: 1;
    line-clamp: 1;
  }
}

.button-secondary-label {
  font-size: 0.75em;
  opacity: 0.8;
  word-wrap: break-word;
  max-width: 100%;
  position: relative;
  z-index: 2;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);
}

.button-tooltip {
  position: absolute;
  bottom: 100%;
  left: 50%;
  transform: translateX(-50%) translateY(-8px);
  background-color: rgba(0, 0, 0, 0.9);
  color: white;
  padding: var(--spacing-xs) var(--spacing-sm);
  border-radius: var(--radius-sm);
  font-size: clamp(0.60rem, 2vw + 0.38rem, 0.90rem);
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--transition-fast);
  z-index: 100;
}

.deck-button:hover .button-tooltip {
  opacity: 1;
}

/* Edit mode keeps the same card; the border brightens slightly. */
.deck-button.edit-mode {
  border-color: rgba(255, 255, 255, 0.26);
}

.deck-button.edit-mode:hover {
  border-color: rgba(74, 163, 255, 0.6);
}

/* Disabled button styles */
.deck-button.disabled {
  opacity: 0.4;
  cursor: not-allowed;
  filter: grayscale(0.5);
}

.deck-button.disabled:hover {
  transform: none;
  box-shadow: inherit;
}

.deck-button.disabled:active {
  transform: none;
}

.deck-button.disabled .button-content {
  pointer-events: none;
}

/* Idle loops are independent from press motion. */
.motion-off .button-icon > * { animation: none !important; }
@media (prefers-reduced-motion: reduce) {
  .deck-button .button-icon > * { animation: none !important; }
}

@container (max-height: 112px) {
  .deck-button:not(.deck-button-fullart) .button-content {
    gap: 2px;
    padding: 4px;
  }
  .deck-button:not(.deck-button-folder) .button-content .button-icon:has(.fontawesome-icon, .custom-icon) {
    padding: 2px;
    min-height: 0;
    min-width: 0;
    border-radius: 9px;
  }
  .button-icon :is(.fontawesome-icon, .custom-icon) {
    max-height: 32cqh;
    max-width: 40cqw;
  }
  .button-label { font-size: clamp(13px, 17cqh, 16px) !important; }
  .button-secondary-label { font-size: clamp(10px, 15cqh, 12px) !important; }
}

@container (max-height: 84px) {
  .button-content:has(.button-secondary-label) .fontawesome-icon { max-height: 25cqh; }
  .deck-button .button-content:has(.button-secondary-label) { gap: 1px; padding: 2px; }
}

/* Glow pulse on trigger */
.deck-button.triggered {
  animation: glow-pulse 0.4s ease-out forwards;
}

@keyframes glow-pulse {
  0% { box-shadow: 0 0 0 0 rgba(var(--color-primary-rgb, 52, 152, 219), 0.6); }
  70% { box-shadow: 0 0 0 10px rgba(var(--color-primary-rgb, 52, 152, 219), 0); }
  100% { box-shadow: 0 0 0 0 rgba(var(--color-primary-rgb, 52, 152, 219), 0); }
}

/* --- Live action state --------------------------------------------------- */
/* A press used to give no feedback on the button itself, so a Claude prompt
   that runs for half a minute looked like a tap that did nothing. */
.button-state {
  position: absolute;
  top: 6px;
  right: 8px;
  z-index: 4;
  font-size: clamp(0.75rem, 1vw + 0.4rem, 0.95rem);
  line-height: 1;
  pointer-events: none;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.6);
}

.button-cancel {
  position: absolute;
  top: 6px;
  right: 6px;
  z-index: 6;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.4);
  background: rgba(220, 38, 38, 0.92);
  color: #fff;
  font-size: clamp(0.7rem, 1vw + 0.45rem, 0.9rem);
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
}
html.device-tablet .button-cancel,
html.device-phone .button-cancel { width: 34px; height: 34px; font-size: clamp(0.85rem, 1vw + 0.5rem, 1rem); }

.button-state.is-running {
  color: rgba(255, 255, 255, 0.9);
}

.button-state.is-success {
  color: #4ade80;
  animation: state-pop 220ms ease-out;
}

.button-state.is-error {
  color: #f87171;
  animation: state-pop 220ms ease-out;
}

@keyframes state-pop {
  from { transform: scale(0.4); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}

/* Persistent value for widget buttons: a PR count, a CI result. */
.button-badge {
  position: absolute;
  top: 6px;
  left: 8px;
  z-index: 4;
  min-width: 20px;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: clamp(0.7rem, 0.9vw + 0.35rem, 0.85rem);
  font-weight: 700;
  line-height: 1.5;
  text-align: center;
  color: #fff;
  background: rgba(30, 41, 59, 0.85);
  border: 1px solid rgba(255, 255, 255, 0.18);
  pointer-events: none;
}

.button-badge.tone-warning {
  background: rgba(217, 119, 6, 0.9);
  border-color: rgba(255, 255, 255, 0.25);
}

.button-badge.tone-success {
  background: rgba(22, 163, 74, 0.9);
  border-color: rgba(255, 255, 255, 0.25);
}

.button-badge.tone-critical {
  background: rgba(220, 38, 38, 0.9);
  border-color: rgba(255, 255, 255, 0.25);
}

/* --- Conditional-style rule patches (DL-122) --------------------------------
   then.tone tints the key's edge; then.dim fades the face contents. */
.deck-button.rule-tone-warning {
  border-color: rgba(217, 119, 6, 0.85);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.18),
    0 10px 24px rgba(8, 6, 30, 0.28),
    0 0 0 2px rgba(217, 119, 6, 0.45);
}

.deck-button.rule-tone-critical {
  border-color: rgba(220, 38, 38, 0.9);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.18),
    0 10px 24px rgba(8, 6, 30, 0.28),
    0 0 0 2px rgba(220, 38, 38, 0.55);
}

.deck-button.rule-tone-success {
  border-color: rgba(34, 197, 94, 0.85);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.18),
    0 10px 24px rgba(8, 6, 30, 0.28),
    0 0 0 2px rgba(34, 197, 94, 0.45);
}

.deck-button.rule-tone-accent {
  border-color: var(--color-primary, #5b8cff);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.18),
    0 10px 24px rgba(8, 6, 30, 0.28),
    0 0 0 2px color-mix(in srgb, var(--color-primary, #5b8cff) 55%, transparent);
}

.deck-button.rule-dim .button-content {
  opacity: 0.45;
  filter: saturate(0.55);
}

/* The running state is a progress indicator, not decoration. */
@media (prefers-reduced-motion: reduce) {
  .button-state.is-success,
  .button-state.is-error {
    animation: none;
  }
}
</style>

