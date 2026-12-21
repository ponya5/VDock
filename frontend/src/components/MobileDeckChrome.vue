<template>
  <footer v-show="!railHidden" class="mc-footer" @pointerdown.capture="restartRailTimer">
    <div
      ref="railRef"
      class="mc-scene-rail"
      :style="{ '--scene-slots': visibleSlots }"
      :class="{ 'wipe-next': wipeDir === 'next', 'wipe-prev': wipeDir === 'prev', 'swipe-scenes': railFits }"
      role="radiogroup"
      @keydown.left.prevent="stepScene(-1)"
      @keydown.right.prevent="stepScene(1)"
      aria-label="Scene selector"
    >
      <!-- Measured glider: sized from the active segment's real box so it
           stays aligned once the rail scrolls (a %-of-container glider
           misplaces under overflow). -->
      <span class="mc-glider" :class="{ still: !settingsStore.animationsEnabled }" :style="gliderStyle" aria-hidden="true"></span>
      <button
        v-for="(scene, i) in scenes"
        :key="scene.id"
        type="button"
        role="radio"
        :aria-checked="i === currentSceneIndex ? 'true' : 'false'"
        :tabindex="i === currentSceneIndex ? 0 : -1"
        :aria-label="scene.name"
        :title="scene.name"
        class="mc-seg"
        :class="{
          'is-active': i === currentSceneIndex,
          'agent-waiting': sceneWaiting(scene),
          'seg-sweep-out': sweep?.out === i,
          'seg-sweep-in': sweep?.in === i,
          'seg-sweep-back': sweepBack?.idx === i,
        }"
        :style="segmentSwipeStyle(i)"
        @click="selectScene(i)"
      >
        <img
          v-if="segLogo(scene)"
          :src="segLogo(scene)!"
          class="mc-seg-logo"
          alt=""
          aria-hidden="true"
        />
        <FontAwesomeIcon v-else-if="scene.icon" :icon="parseIcon(scene.icon)" class="mc-seg-icon" />
        <span
          v-if="!segLogo(scene) && !scene.icon"
          class="mc-seg-initial"
          aria-hidden="true"
        >{{ sceneInitial(scene) }}</span>
        <span class="mc-seg-label">{{ shortName(scene) }}</span>
        <span
          v-if="needsApproval(scene) || sceneAppIsLive(scene, appIntegrations) || sceneWaiting(scene)"
          :class="{ approval: needsApproval(scene), 'agent-waiting': sceneWaiting(scene) }"
          class="mc-live"
          :title="needsApproval(scene) ? 'Needs approval' : sceneWaiting(scene) ? `${scene.name}'s agent is waiting for input` : `${scene.name}'s app is running`"
        ></span>
      </button>
    </div>

    <button v-if="!railFits && scenes.length > 1" class="mc-all" type="button"
      aria-label="All scenes" @click="sceneList?.showModal()">
      <FontAwesomeIcon :icon="['fas', 'table-cells-large']" />
    </button>
    <dialog ref="sceneList" class="mc-list" aria-label="All scenes" @click.self="sceneList?.close()">
      <div>
        <strong>All scenes</strong>
        <button type="button" aria-label="Close" @click="sceneList?.close()"><FontAwesomeIcon :icon="['fas', 'xmark']" /></button>
      </div>
      <button v-for="(scene, i) in scenes" :key="scene.id" type="button"
        :aria-current="i === currentSceneIndex" @click="sceneList?.close(); selectScene(i)">
        <img v-if="segLogo(scene)" class="mc-seg-logo" :src="segLogo(scene)!" alt="" />
        <FontAwesomeIcon v-else :icon="scene.icon ? parseIcon(scene.icon) : ['fas','layer-group']" />
        <span>{{ scene.name }}</span>
        <FontAwesomeIcon v-if="needsApproval(scene) || sceneWaiting(scene)" :icon="['fas', 'bell']" />
        <FontAwesomeIcon v-if="i === currentSceneIndex" :icon="['fas', 'check']" />
      </button>
    </dialog>
  </footer>

  <header class="mobile-chrome" :class="{ 'rail-hidden': railHidden }" @pointerdown.capture="restartRailTimer">
    <div v-if="!railHidden" class="mc-host" :title="host">
      <FontAwesomeIcon :icon="['fas','desktop']" />
      <strong>{{ host }}</strong>
      <span :class="{ offline: !connection.live }">
        {{ connection.live ? 'Live' : connection.status === 'connected' ? 'Connecting' : connection.status }}
      </span>
    </div>
    <button v-if="!railHidden && needsYou && settingsStore.missionControlEnabled !== false"
      class="mc-attention" type="button" :aria-label="needsYou + ' need attention'" @click="onMissionControl">
      <FontAwesomeIcon :icon="['fas','bell']" /> {{ needsYou }} <span>waiting</span>
    </button>
    <div v-if="totalPages > 1 && !railHidden" class="mc-pages">
      <button type="button" class="mc-page-btn" aria-label="Previous page" @click="emit('previousPage')">
        <FontAwesomeIcon :icon="['fas', 'chevron-left']" />
      </button>
      <span class="mc-page-ind">{{ currentPageIndex + 1 }}/{{ totalPages }}</span>
      <button type="button" class="mc-page-btn" aria-label="Next page" @click="emit('nextPage')">
        <FontAwesomeIcon :icon="['fas', 'chevron-right']" />
      </button>
    </div>

    <!-- Fullscreen is promoted out of the overflow menu (DL-067): most
         mobile browsers refuse an unprompted requestFullscreen() call, so
         this needs to be a one-tap, hard-to-miss target rather than
         something buried behind ⋮. It pulses until the user has either
         entered fullscreen or dismissed the suggestion once this visit.
         The callout bubble (DL-067 follow-up) spells it out in words for
         the first few seconds — mainly for a phone that just landed here
         fresh off a QR-code scan and has never seen this bar before.

         Hidden entirely once already running standalone (launched from an
         iOS Home Screen icon or an installed PWA) — there's no browser
         chrome left to hide in that case (DL-067 second follow-up). -->
    <button
      v-if="railHidden"
      type="button"
      class="mc-reveal-btn"
      aria-label="Show scenes"
      title="Show scenes"
      data-testid="mc-reveal-rail"
      @click="revealRail"
    >
      <FontAwesomeIcon :icon="['fas', 'bars']" />
      <span v-if="needsYou > 0" class="mc-more-badge" aria-hidden="true"></span>
    </button>

    <span
      v-if="countdownActive && !railHidden"
      :key="countdownKey"
      class="mc-countdown"
      :style="{ animationDuration: `${autoHideSeconds}s` }"
      data-testid="mc-countdown"
      aria-hidden="true"
    ></span>

    <div v-if="!isStandalone" class="mc-fullscreen-wrap">
      <div
        v-if="!isFullscreen && showFullscreenCallout"
        class="mc-fullscreen-callout"
        role="status"
      >
        {{ fullscreenUnsupported ? IOS_FULLSCREEN_CALLOUT : 'Tap for fullscreen' }}
        <span class="mc-fullscreen-callout-arrow" aria-hidden="true"></span>
      </div>
      <button
        type="button"
        class="mc-fullscreen-btn"
        :class="{ 'mc-suggest': !isFullscreen && suggestFullscreen }"
        :aria-label="fullscreenButtonLabel"
        :title="fullscreenButtonLabel"
        @click="onFullscreen"
      >
        <FontAwesomeIcon :icon="['fas', fullscreenButtonIcon]" />
      </button>
    </div>

    <button v-if="showStyleShortcut" type="button" class="mc-style-btn"
      aria-label="Tile styles" @click="openLooks">
      <FontAwesomeIcon :icon="['fas', 'palette']" />
    </button>
    <div ref="menuWrapRef" class="mc-more-wrap">
      <button
        type="button"
        class="mc-more-btn"
        aria-label="Mission Control and more"
        :aria-expanded="menuOpen ? 'true' : 'false'"
        @click="menuOpen = !menuOpen"
      >
        <FontAwesomeIcon :icon="['fas', 'satellite-dish']" />
        <span v-if="needsYou > 0" class="mc-more-badge" aria-hidden="true"></span>
      </button>
      <div v-show="menuOpen" class="mc-menu" role="menu">
        <div ref="alertSlot" class="mc-alerts" @click="menuOpen = false" />
        <button v-if="scenes[currentSceneIndex]" type="button" role="menuitem" class="mc-menu-item"
          @click="menuOpen = false; showBackground = true">
          <FontAwesomeIcon :icon="['fas', 'image']" /> Scene background
        </button>
        <button v-if="!showStyleShortcut" type="button" role="menuitem" class="mc-menu-item" data-testid="mc-menu-styles" @click="openLooks">
          <FontAwesomeIcon :icon="['fas', 'palette']" />
          <span>Tile styles</span>
          <span class="mc-look-name">{{ tileLooks.find(item => item.id === (devicePrefs.tileLook ?? 'saved'))?.name }}</span>
        </button>
        <button
          v-if="settingsStore.missionControlEnabled !== false"
          type="button"
          role="menuitem"
          class="mc-menu-item"
          data-testid="mc-menu-mission"
          @click="onMissionControl"
        >
          <FontAwesomeIcon :icon="['fas', 'satellite-dish']" />
          <span>Mission Control</span>
          <span v-if="needsYou > 0" class="mc-menu-count">{{ needsYou }}</span>
        </button>
        <button
          type="button"
          role="menuitem"
          class="mc-menu-item"
          data-testid="mc-menu-layout"
          @click="toggleLayout"
        >
          <FontAwesomeIcon :icon="['fas', 'table-cells-large']" />
          <span>Layout: {{ devicePrefs.layout === 'fit' ? 'Fit to screen' : 'As designed' }}</span>
        </button>
        <button
          type="button"
          role="menuitem"
          class="mc-menu-item"
          data-testid="mc-menu-day-mode"
          @click="cycleDayMode"
        >
          <FontAwesomeIcon :icon="['fas', settingsStore.dayMode === 'off' ? 'moon' : 'sun']" />
          <span>Look: {{ { off: 'Dark', on: 'Day', auto: 'Auto' }[settingsStore.dayMode ?? 'off'] }}</span>
        </button>
        <button
          type="button"
          role="menuitem"
          class="mc-menu-item"
          data-testid="mc-menu-rail-autohide"
          @click="cycleRailAutoHide"
        >
          <FontAwesomeIcon :icon="['fas', 'eye-slash']" />
          <span>Auto-hide scenes: {{ autoHideSeconds ? `${autoHideSeconds}s` : 'Off' }}</span>
        </button>
        <button
          type="button"
          role="menuitem"
          class="mc-menu-item"
          data-testid="mc-menu-keep-awake"
          @click="devicePrefs.keepAwake = !devicePrefs.keepAwake"
        >
          <FontAwesomeIcon :icon="['fas', 'lightbulb']" />
          <span class="mc-menu-label">
            Keep screen on: {{ devicePrefs.keepAwake ? 'On' : 'Off' }}
            <small v-if="keepAwakeNeedsApp" class="mc-menu-hint" data-testid="mc-keep-awake-hint">
              Works in fullscreen or the Home Screen app. If the screen still dims, raise Auto-Lock / Screen timeout in the phone's settings.
            </small>
          </span>
        </button>
        <template v-if="canConfigure">
          <button type="button" role="menuitem" class="mc-menu-item" data-testid="mc-menu-edit" @click="onMenu('edit')">
            <FontAwesomeIcon :icon="['fas', 'pen-to-square']" />
            <span>Edit buttons</span>
          </button>
          <button type="button" role="menuitem" v-if="canOpenSettings()" class="mc-menu-item" data-testid="mc-menu-settings" @click="onMenu('openSettings')">
            <FontAwesomeIcon :icon="['fas', 'gear']" />
            <span>Settings</span>
          </button>
        </template>
        <button
          v-if="!isStandalone"
          type="button"
          role="menuitem"
          class="mc-menu-item"
          data-testid="mc-menu-install"
          @click="onInstall"
        >
          <FontAwesomeIcon :icon="['fas', 'square-plus']" />
          <span>Add to Home Screen</span>
        </button>
        <button type="button" role="menuitem" class="mc-menu-item" @click="onRefresh">
          <FontAwesomeIcon :icon="['fas', 'rotate-right']" :spin="isRefreshing" />
          <span>Refresh</span>
        </button>
        <!-- Only the desktop app can quit; a browser tab just showed an alert. -->
        <button v-if="isElectron()" type="button" role="menuitem" class="mc-menu-item mc-menu-danger" @click="onExit">
          <FontAwesomeIcon :icon="['fas', 'power-off']" />
          <span>Exit VDock</span>
        </button>
        <!-- The corner watermark is off on touch screens (it covered controls). -->
        <p class="mc-menu-version" data-testid="mc-menu-version">VDock v{{ appVersion }}</p>
      </div>
    </div>

    <!-- Teleported: inside the top bar it sat under floating buttons (DL-011). -->
    <Teleport to="body">
      <SceneBackgroundSheet v-if="showBackground && scenes[currentSceneIndex]"
        :scene-name="scenes[currentSceneIndex].name" @close="showBackground = false" />
      <TileLookPicker v-if="showLooks" @close="showLooks = false" />
      <InstallSheet v-if="showInstall" @close="showInstall = false" />
    </Teleport>

    <!-- Exit confirmation (same flow as the desktop header). -->
    <div v-if="showExitConfirm" class="mc-confirm-overlay" @click.self="cancelExit">
      <div class="mc-confirm-dialog" role="alertdialog" aria-modal="true" aria-label="Exit VDock">
        <div class="mc-confirm-icon">
          <FontAwesomeIcon :icon="['fas', 'power-off']" />
        </div>
        <h3>Exit VDock?</h3>
        <p>This will close the application.</p>
        <div class="mc-confirm-actions">
          <button type="button" class="mc-confirm-btn" @click="cancelExit">Cancel</button>
          <button type="button" class="mc-confirm-btn mc-confirm-danger" @click="confirmExit">Exit</button>
        </div>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
import { canOpenSettings } from '@/utils/settingsAccess'
import { useMediaQuery } from '@vueuse/core'
import { defineAsyncComponent, computed, ref, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { useElectron } from '@/composables/useElectron'
import { refreshVdock } from '@/composables/useVdockRefresh'
import { useAppIntegrations } from '@/composables/useAppIntegrations'
import { useSettingsStore } from '@/stores/settings'
import { startAppDetection, stopAppDetection, sceneAppIsLive, sceneLogo, sceneAppProfile, loadProfileMaps } from '@/services/appDetection'
import { connection } from '@/services/connection'
import { agentStateEntry, initAgentState } from '@/services/agentState'
import { sceneAgentIsWaiting, sceneWaitingAgent } from '@/services/agentWaiting'
import { sceneSwipe } from '@/services/sceneSwipe'
import { normalizeFaIcon } from '@/utils/normalizeFaIcon'
import { vibrate } from '@/utils/haptics'
import { useNeedsYouCount } from '@/composables/useNeedsYouCount'
import { useDevicePrefs } from '@/services/devicePrefs'
import { RAIL_AUTO_HIDE_CHOICES } from '@/utils/sceneBarAutoHide'
import { useMobileChromeRail } from '@/composables/useMobileChromeRail'
import { hasWakeLockApi } from '@/services/keepAwake'
import { openMissionControl } from '@/services/missionControl'
import { supportsFullscreenApi, isRunningStandalone } from '@/utils/fullscreenSupport'
import { IOS_FULLSCREEN_CALLOUT } from '@/utils/installCopy'
import InstallSheet from '@/components/InstallSheet.vue'
import { tileLooks } from '@/utils/tileLook'
import { useSwipe } from '@/composables/useGestures'
import type { Scene } from '@/types'
import { version as appVersion } from '../../package.json'

interface Props {
  scenes: Scene[]
  currentSceneIndex: number
  totalPages: number
  currentPageIndex: number
  /** Tablet and panel editing. Full Settings has a separate device gate. */
  canConfigure?: boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{
  setScene: [sceneId: string]
  previousPage: []
  nextPage: []
  edit: []
  openSettings: []
}>()

const appIntegrations = useAppIntegrations()
const settingsStore = useSettingsStore()
const needsYou = useNeedsYouCount()
const devicePrefs = useDevicePrefs()
const TileLookPicker = defineAsyncComponent(() => import('./TileLookPicker.vue'))
const host = window.location.hostname || 'VDock'
const SceneBackgroundSheet = defineAsyncComponent(() => import('./SceneBackgroundSheet.vue'))
const showBackground = ref(false)
const sceneList = ref<HTMLDialogElement>()
const showLooks = ref(false)
function needsApproval(scene: Scene) {
  return agentStateEntry(sceneAppProfile(scene, appIntegrations.value)?.status_source)?.state === 'permission'
}
function openLooks() {
  menuOpen.value = false
  showLooks.value = true
}

// Short landscape: the scene bar folds away after a few idle seconds (opt-in,
// per device). Fullscreen and the menu button stay docked on the right.
const { docked: railDocked, alertSlot } = useMobileChromeRail()
const railHidden = ref(false)
const wideHeader = useMediaQuery('(min-width: 520px)')
const showStyleShortcut = computed(() => wideHeader.value && !railHidden.value && props.totalPages <= 1)
const autoHideSeconds = computed(() => settingsStore.sceneBarAutoHideSeconds ?? 0)
/** Bumped each time the idle countdown (re)starts so the progress line restarts. */
const countdownKey = ref(0)
const countdownActive = ref(false)
const shortLandscape = ref(false)
let railTimer: ReturnType<typeof setTimeout> | null = null
function updateShortLandscape() {
  shortLandscape.value = window.innerWidth > window.innerHeight && window.innerHeight <= 520
}
function stopRailTimer() {
  if (railTimer) clearTimeout(railTimer)
  railTimer = null
  countdownActive.value = false
}
function restartRailTimer() {
  stopRailTimer()
  if (!shortLandscape.value || !autoHideSeconds.value || railHidden.value) return
  countdownKey.value++
  countdownActive.value = true
  railTimer = setTimeout(() => {
    if (menuOpen.value || showLooks.value || showBackground.value || sceneList.value?.open) { restartRailTimer(); return }
    railHidden.value = true
    countdownActive.value = false
  }, autoHideSeconds.value * 1000)
}
function revealRail() {
  railHidden.value = false
  restartRailTimer()
}
function cycleRailAutoHide() {
  const i = RAIL_AUTO_HIDE_CHOICES.indexOf(autoHideSeconds.value as typeof RAIL_AUTO_HIDE_CHOICES[number])
  settingsStore.sceneBarAutoHideSeconds = RAIL_AUTO_HIDE_CHOICES[(i + 1) % RAIL_AUTO_HIDE_CHOICES.length]
  void settingsStore.saveSettings()
}
function cycleDayMode() {
  const order = ['off', 'on', 'auto'] as const
  const i = order.indexOf((settingsStore.dayMode ?? 'off') as typeof order[number])
  settingsStore.dayMode = order[(i + 1) % order.length]
  void settingsStore.saveSettings()
}
watch([shortLandscape, autoHideSeconds, () => props.currentSceneIndex], () => {
  if (!shortLandscape.value || !autoHideSeconds.value) railHidden.value = false
  restartRailTimer()
})
watch([railHidden, shortLandscape], () => { railDocked.value = railHidden.value && shortLandscape.value }, { immediate: true })
onMounted(() => {
  updateShortLandscape()
  window.addEventListener('resize', updateShortLandscape)
  restartRailTimer()
})
onUnmounted(() => {
  window.removeEventListener('resize', updateShortLandscape)
  stopRailTimer()
  railDocked.value = false
})
const { quitApp, isElectron, toggleFullscreen: toggleElectronFullscreen, isFullscreen: getElectronFullscreen } = useElectron()

// The desktop pill owns this watcher — on mobile it doesn't mount, so the
// rail starts detection itself or the live dots never light up.
watch(() => settingsStore.appScanningEnabled,
  enabled => (enabled ? startAppDetection() : stopAppDetection()),
  { immediate: true })

// Same waiting-agent feed the desktop rail uses (idempotent): the phone's
// scene segments flag an idle agent on another scene too.
onMounted(() => {
  initAgentState()
  void loadProfileMaps()
})

/** DL-080 follow-up: this scene's agent sits idle, waiting for input. */
const waitingAlertsOn = computed(() => settingsStore.agentWaitingGlowEnabled !== false)

function sceneWaiting(scene: Scene): boolean {
  return waitingAlertsOn.value && sceneAgentIsWaiting(scene, appIntegrations.value)
}

/** Gallery logo for the scene's app, or null → the FA icon renders. */
function segLogo(scene: Scene): string | null {
  return sceneLogo(scene, appIntegrations.value)
}

async function stepScene(delta: number) {
  const count = props.scenes.length
  if (!count) return
  const index = (props.currentSceneIndex + delta + count) % count
  selectScene(index)
  await nextTick()
  segments()[index]?.focus({ preventScroll: true })
}

// Keep the two Claude scenes distinguishable on a 320px phone.
function shortName(scene: Scene) {
  if (!shortLandscape.value && (scene.name === 'Claude Code' || scene.name === 'Claude Cowork')) {
    const short = scene.name === 'Claude Code' ? 'Claude CLI' : 'Cowork'
    if (!props.scenes.some(s => s.name === short)) return short
  }
  return scene.name
}

function sceneInitial(scene: Scene): string {
  return (scene.name.trim()[0] ?? '?').toUpperCase()
}

function parseIcon(iconValue: unknown) {
  return normalizeFaIcon(iconValue)
}

function selectScene(index: number) {
  if (index === props.currentSceneIndex) return
  vibrate(10)
  emit('setScene', props.scenes[index].id)
}

// --- Measured glider -----------------------------------------------------------
// Positions come from the active segment's offset box inside the scroll
// content, so the indicator tracks correctly no matter how far the rail
// is scrolled. Re-measured on scene/list changes and rail resizes.
const railRef = ref<HTMLElement | null>(null)
// Preserve native scrolling for long scene lists. When the whole row fits
// it can also switch scenes, even over a deck full of sliders and holds.
const railFits = ref(false)
const visibleSlots = ref(1)
const landscape = useMediaQuery('(orientation: landscape)')
useSwipe(railRef, {
  onSwipeEnd(direction) {
    if (!railFits.value || props.scenes.length < 2 || (direction !== 'LEFT' && direction !== 'RIGHT')) return
    const count = props.scenes.length
    selectScene((props.currentSceneIndex + (direction === 'LEFT' ? 1 : -1) + count) % count)
  }
})
// Vue does not guarantee v-for template ref order after reordering.
const segments = () => railRef.value?.querySelectorAll<HTMLButtonElement>('.mc-seg') ?? []
const gliderStyle = ref<Record<string, string>>({ opacity: '0' })

async function measureGlider() {
  await nextTick()
  if (railHidden.value) return
  const buttons = segments()
  const el = buttons[props.currentSceneIndex]
  if (!el || !railRef.value) {
    gliderStyle.value = { opacity: '0' }
    return
  }
  const rail = railRef.value
  // Include the optional jump button in the available space so rotating
  // back to a wide screen cannot leave the footer stuck in overflow mode.
  const available = rail.clientWidth + (rail.parentElement?.querySelector<HTMLElement>('.mc-all')?.offsetWidth ?? 0)
  // Size a whole number of tabs between the safe insets. Reserve the
  // jump button only when the complete list cannot fit at touch size.
  const css = getComputedStyle(rail)
  const gap = parseFloat(css.columnGap) || 2
  const minimum = parseFloat(css.getPropertyValue('--scene-min')) || 76
  const capacity = (width: number) => Math.max(1, Math.floor((width + gap) / (minimum + gap)))
  railFits.value = buttons.length <= capacity(available)
  visibleSlots.value = railFits.value ? buttons.length : capacity(available - 44)
  await nextTick()
  if (!rail.contains(el) || railHidden.value) return
  gliderStyle.value = {
    transform: `translateX(${el.offsetLeft}px)`,
    width: `${el.offsetWidth}px`,
    opacity: '1',
  }
  // A scene change from anywhere (rail tap, page swipe) keeps the active
  // segment visible — nearest-edge scroll, no jarring jumps.
  const longJump = Math.abs(el.offsetLeft - rail.scrollLeft) > rail.clientWidth * 1.25
  const instant = longJump || reduceMotion || !settingsStore.animationsEnabled
  el.scrollIntoView?.({ behavior: instant ? 'instant' : 'smooth', block: 'nearest', inline: 'nearest' })
}

let railObserver: ResizeObserver | null = null
watch(() => [props.currentSceneIndex, railHidden.value, landscape.value, ...props.scenes.map(s => s.id + ':' + s.name)], measureGlider)
onMounted(() => {
  measureGlider()
  scrollWaitingIntoView()
  if (typeof ResizeObserver !== 'undefined' && railRef.value) {
    railObserver = new ResizeObserver(([entry]) => {
      if (entry?.contentRect.width) measureGlider()
    })
    railObserver.observe(railRef.value)
  }
})

/* DL-080 follow-up #4: the rail is horizontally scrollable, so a waiting
   scene's glowing segment can sit entirely off-screen — the frame flashes
   "something waits" while the *where* stays invisible. When a waiting
   scene's segment is clipped, smooth-scroll it into
   view once per waiting episode (`sceneId:entry.ts`, the same episode key
   the snooze dismissal uses). Applies to the active scene too — the
   glider only re-scrolls it into view on scene *change*. Marked before
   the scroll so a user who then scrolls away is never fought; a fresh
   `ready` event is a new episode. */
const waitingRailKey = computed(() =>
  props.scenes
    .map(s => {
      const w = sceneWaitingAgent(s, appIntegrations.value)
      return w ? `${s.id}:${w.entry.ts}` : ''
    })
    .join(','),
)
const autoScrolledWaits = new Set<string>()

function scrollWaitingIntoView() {
  const rail = railRef.value
  if (!rail || !waitingAlertsOn.value) return
  const liveKeys = new Set(waitingRailKey.value.split(',').filter(Boolean))
  for (const k of autoScrolledWaits) {
    if (!liveKeys.has(k)) autoScrolledWaits.delete(k)
  }
  const buttons = segments()
  for (const [i, scene] of props.scenes.entries()) {
    if (!sceneWaiting(scene)) continue
    const key = `${scene.id}:${sceneWaitingAgent(scene, appIntegrations.value)?.entry.ts ?? 0}`
    if (autoScrolledWaits.has(key)) continue
    const el = buttons[i]
    if (!el) continue
    autoScrolledWaits.add(key)
    const clipped =
      el.offsetLeft < rail.scrollLeft - 1 ||
      el.offsetLeft + el.offsetWidth > rail.scrollLeft + rail.clientWidth + 1
    if (clipped) {
      const instant = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      el.scrollIntoView({ behavior: instant ? 'auto' : 'smooth', block: 'nearest', inline: 'nearest' })
    }
    break
  }
}

watch(waitingRailKey, () => void nextTick().then(scrollWaitingIntoView))

/* --- DL-082: directional dissolve on scene switch -------------------------
   Same mechanism as the desktop GlassPillSceneSelector — see that file for
   the full technique. While a horizontal scene swipe tracks, the active
   segment dissolves 1:1 under the finger; on commit the outgoing segment
   finishes the wave (resuming from `--sweep-from`) and re-forms inactive,
   the incoming one dissolves in; on cancel the wipe reverses. */
interface SegSweep {
  out: number
  in: number
  dir: 'next' | 'prev'
  fromPos: number
  fromOp: number
}
const sweep = ref<SegSweep | null>(null)
const sweepBack = ref<{ idx: number; dir: 'next' | 'prev'; fromPos: number; fromOp: number } | null>(null)
let sweepTimer: ReturnType<typeof setTimeout> | null = null
let sweepBackTimer: ReturnType<typeof setTimeout> | null = null

function dragMaskPos(dir: 'next' | 'prev', progress: number): number {
  const travel = 55 * Math.min(progress, 1)
  return dir === 'next' ? 100 - travel : travel
}
function dragOpacity(progress: number): number {
  return 1 - 0.5 * Math.min(progress, 1)
}

const WIPE_GRADIENTS = {
  next: 'linear-gradient(to right, transparent 0%, transparent 42%, #000 58%, #000 100%)',
  prev: 'linear-gradient(to right, #000 0%, #000 42%, transparent 58%, transparent 100%)',
} as const

const wipeDir = computed(() =>
  sweep.value?.dir ?? sweepBack.value?.dir ?? (sceneSwipe.dragging ? sceneSwipe.dir : null),
)

const reduceMotion =
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)

function segmentSwipeStyle(i: number): Record<string, string> | undefined {
  if (sweep.value && sweep.value.out === i) {
    return {
      '--sweep-from': `${sweep.value.fromPos}%`,
      '--sweep-from-op': String(sweep.value.fromOp),
    } as Record<string, string>
  }
  if (sweepBack.value && sweepBack.value.idx === i) {
    return {
      '--sweep-from': `${sweepBack.value.fromPos}%`,
      '--sweep-from-op': String(sweepBack.value.fromOp),
    } as Record<string, string>
  }
  if (!sceneSwipe.dragging || i !== props.currentSceneIndex) return undefined
  if (reduceMotion || !settingsStore.animationsEnabled) {
    return { opacity: String(dragOpacity(sceneSwipe.progress)), transition: 'none' }
  }
  const grad = WIPE_GRADIENTS[sceneSwipe.dir]
  return {
    '-webkit-mask-image': grad,
    'mask-image': grad,
    '-webkit-mask-size': '250% 100%',
    'mask-size': '250% 100%',
    '-webkit-mask-position': `${dragMaskPos(sceneSwipe.dir, sceneSwipe.progress)}% 0`,
    'mask-position': `${dragMaskPos(sceneSwipe.dir, sceneSwipe.progress)}% 0`,
    opacity: String(dragOpacity(sceneSwipe.progress)),
    transition: 'none',
  }
}

watch(() => props.currentSceneIndex, (newIdx, oldIdx) => {
  if (newIdx === oldIdx) return
  const n = props.scenes.length
  const forward = (newIdx - oldIdx + n) % n
  const dir = forward <= n - forward ? 'next' : 'prev'
  const p = sceneSwipe.justSwiped ? Math.min(sceneSwipe.progress, 1) : 0
  sceneSwipe.justSwiped = false
  sweepBack.value = null
  if (reduceMotion || !settingsStore.animationsEnabled) return
  sweep.value = {
    out: oldIdx,
    in: newIdx,
    dir,
    fromPos: dragMaskPos(dir, p),
    fromOp: dragOpacity(p),
  }
  if (sweepTimer) clearTimeout(sweepTimer)
  sweepTimer = setTimeout(() => { sweep.value = null }, 620)
})

watch(() => sceneSwipe.dragging, (dragging) => {
  if (reduceMotion || !settingsStore.animationsEnabled || dragging || sceneSwipe.justSwiped || sceneSwipe.progress === 0) return
  const dir = sceneSwipe.dir
  sweepBack.value = {
    idx: props.currentSceneIndex,
    dir,
    fromPos: dragMaskPos(dir, sceneSwipe.progress),
    fromOp: dragOpacity(sceneSwipe.progress),
  }
  if (sweepBackTimer) clearTimeout(sweepBackTimer)
  sweepBackTimer = setTimeout(() => { sweepBack.value = null }, 320)
})

// --- Overflow menu --------------------------------------------------------------
const menuOpen = ref(false)
const menuWrapRef = ref<HTMLElement | null>(null)

function onDocPointerDown(e: PointerEvent) {
  if (menuOpen.value && menuWrapRef.value && !menuWrapRef.value.contains(e.target as Node)) {
    menuOpen.value = false
  }
}
document.addEventListener('pointerdown', onDocPointerDown)

const isFullscreen = ref(typeof document !== 'undefined' && !!document.fullscreenElement)
const isRefreshing = ref(false)
const showExitConfirm = ref(false)
// Pulses the fullscreen button until the user acts on it once this visit —
// most mobile browsers block the unattended auto-fullscreen attempt below,
// so this is the actual, reliable way in for most phones.
const suggestFullscreen = ref(true)
// Spells the pulse out in words for a few seconds, then fades — a silent
// pulsing border is easy to miss on a phone screen someone is seeing for
// the first time right after scanning the connect QR code.
const showFullscreenCallout = ref(true)
const IOS_HINT_SEEN_KEY = 'vdock.iosHomeScreenHintSeen'
let fullscreenCalloutTimer: ReturnType<typeof setTimeout> | null = null

// Already running without browser chrome (launched from an iOS Home Screen
// icon, or an installed PWA elsewhere) — nothing left for this control to
// toggle. Computed once per mount; it can't change while the page is open.
const isStandalone = isRunningStandalone()

// Screen Wake Lock only exists in a secure context; on plain http the deck
// falls back to a video keep-awake that some phones ignore (DL-011) - so say
// how to make sure, in the phone's own words.
const keepAwakeNeedsApp = !hasWakeLockApi()
const showInstall = ref(false)

function onMenu(action: 'edit' | 'openSettings') {
  menuOpen.value = false
  if (action === 'edit') emit('edit')
  else emit('openSettings')
}

function onInstall() {
  menuOpen.value = false
  showInstall.value = true
}

// iPhone Safari never implements the Fullscreen API (see fullscreenSupport.ts)
// — Electron always has its own native call, so only a plain browser tab
// without the DOM API is actually stuck.
const fullscreenUnsupported = !isElectron() && !supportsFullscreenApi()

const fullscreenButtonLabel = computed(() => {
  if (fullscreenUnsupported) return 'Add to Home Screen for fullscreen'
  return isFullscreen.value ? 'Exit fullscreen' : 'Enter fullscreen'
})
const fullscreenButtonIcon = computed(() => {
  return isFullscreen.value ? 'compress' : 'expand'
})

function handleFullscreenChange() {
  if (!isElectron()) isFullscreen.value = !!document.fullscreenElement
}

watch(isFullscreen, (fullscreen) => {
  if (fullscreen) showFullscreenCallout.value = false
})

async function onFullscreen() {
  menuOpen.value = false
  suggestFullscreen.value = false

  // iPhone Safari has no fullscreen API: the real answer is the Home Screen
  // app, so the button opens those steps (DL-011) instead of toggling a hint.
  if (fullscreenUnsupported) {
    showFullscreenCallout.value = false
    showInstall.value = true
    return
  }

  showFullscreenCallout.value = false
  try {
    isFullscreen.value = await toggleElectronFullscreen()
  } catch (err) {
    console.error('Failed to toggle fullscreen:', err)
  }
}

function onMissionControl() {
  menuOpen.value = false
  openMissionControl()
}

// Device-local (DL-147): never part of the synced settings, so flipping it
// on a phone does not touch the desktop or any other device.
function toggleLayout() {
  devicePrefs.layout = devicePrefs.layout === 'fit' ? 'designed' : 'fit'
  menuOpen.value = false
}

async function onRefresh() {
  if (isRefreshing.value) return
  isRefreshing.value = true
  try {
    await refreshVdock()
  } finally {
    isRefreshing.value = false
    menuOpen.value = false
  }
}

function onExit() {
  menuOpen.value = false
  showExitConfirm.value = true
}

function cancelExit() {
  showExitConfirm.value = false
}

async function confirmExit() {
  showExitConfirm.value = false
  try {
    const handled = await quitApp()
    if (!handled) {
      window.alert('VDock is running in a browser tab and cannot close itself. Please close this browser tab/window manually.')
    }
  } catch (error) {
    console.error('Failed to quit VDock:', error)
  }
}

onMounted(() => {
  document.addEventListener('fullscreenchange', handleFullscreenChange)

  // iPhone Safari has no Fullscreen API to attempt at all — skip straight
  // to leaving the "Add to Home Screen" callout up (dismissed only by the
  // user tapping the button) rather than racing it against the 6-second
  // timer below, which exists for the "tap the button" case this isn't.
  if (fullscreenUnsupported) return

  // Best-effort: browsers only honor requestFullscreen() with a recent user
  // gesture, so this silently no-ops on most phone browsers (Safari,
  // Chrome without prior site permission) and only actually lands in
  // contexts that allow it (Electron, an installed PWA that already has
  // fullscreen permission). The pulsing button above is the fallback that
  // always works.
  if (!isFullscreen.value) {
    toggleElectronFullscreen()
      .then(result => { isFullscreen.value = result })
      .catch(() => { /* expected on most mobile browsers — button covers it */ })
  }

  // iPhone: the hint shows once per device - after that the button and the
  // menu's Add to Home Screen carry it (it used to stay up for good, DL-011).
  if (fullscreenUnsupported) {
    let seen = false
    try {
      seen = localStorage.getItem(IOS_HINT_SEEN_KEY) === '1'
      localStorage.setItem(IOS_HINT_SEEN_KEY, '1')
    } catch { /* private mode: show it, it still fades */ }
    if (seen) showFullscreenCallout.value = false
  }
  fullscreenCalloutTimer = setTimeout(() => { showFullscreenCallout.value = false }, 6000)
})
onUnmounted(() => {
  document.removeEventListener('fullscreenchange', handleFullscreenChange)
  document.removeEventListener('pointerdown', onDocPointerDown)
  railObserver?.disconnect()
  if (fullscreenCalloutTimer) clearTimeout(fullscreenCalloutTimer)
})
</script>

<style scoped>
.mobile-chrome {
  position: relative;
  z-index: 40;
  display: flex;
  align-items: center;
  gap: 6px;
  background: #0d1322ce; color: #f2f6ff;
  height: 52px;
  flex-shrink: 0;
  padding: 4px 8px 4px 12px;
  box-sizing: border-box;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

/* Idle countdown: a thin line under the bar that drains until it folds away. */
.mc-countdown {
  position: absolute;
  left: 8px;
  right: 8px;
  bottom: 0;
  height: 3px;
  border-radius: 2px;
  background: #38bdf8;
  transform-origin: left center;
  animation: mc-countdown-drain linear forwards;
  pointer-events: none;
}
@keyframes mc-countdown-drain { from { transform: scaleX(1); } to { transform: scaleX(0); } }
@media (prefers-reduced-motion: reduce) { .mc-countdown { animation-timing-function: steps(10, end); } }

/* Folded: the bar leaves the layout; the buttons dock top-right in a column
   and the deck keeps a gutter for them (DashboardView .chrome-docked). */
.mobile-chrome.rail-hidden {
  position: fixed;
  top: 6px;
  right: calc(6px + env(safe-area-inset-right, 0px));
  width: 44px;
  height: auto;
  padding: 0;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  border-bottom: none;
}
.mc-reveal-btn {
  position: relative;
  flex: 0 0 auto;
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 12px;
  background: rgba(8, 10, 28, 0.7);
  color: rgba(255, 255, 255, 0.9);
  cursor: pointer;
}
.mc-reveal-btn:active { transform: scale(0.94); }

/* --- Scene rail ---------------------------------------------------------- */
.mc-scene-rail {
  --scene-min: 76px;
  --scene-gap: 2px;
  scroll-snap-type: x proximity;
  position: relative;
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: stretch;
  gap: var(--scene-gap);
  padding: 4px 0;
  border-radius: 0;
  overscroll-behavior-x: contain;
  overflow-x: auto;
  scrollbar-width: none;
}
.mc-scene-rail::-webkit-scrollbar { display: none; }
.mc-scene-rail.swipe-scenes { touch-action: pan-y pinch-zoom; }

.mc-glider {
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: 0;
  width: 0;
  border-radius: 12px;
  background: #1b2940;
  box-shadow: inset 0 0 0 1px #819ec93b;
  transition:
    transform 0.25s cubic-bezier(0.23, 1, 0.32, 1),
    width 0.25s cubic-bezier(0.23, 1, 0.32, 1),
    opacity 0.15s ease;
  pointer-events: none;
  z-index: 1;
}

.mc-glider.still { transition: none; }

.mc-seg {
  -webkit-user-select: none;
  user-select: none;
  position: relative;
  z-index: 2;
  flex: 0 0 calc((100% + var(--scene-gap)) / var(--scene-slots) - var(--scene-gap));
  scroll-snap-align: start;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  min-height: 56px;
  padding: 4px;
  border: none;
  border-radius: 12px;
  background: transparent;
  color: #b5c4db;
  font-size: 0.75rem;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.2s ease;
}
.mc-seg:active {
  transform: scale(0.96);
  transition: transform 80ms ease;
}
.mc-seg.is-active { color: #fff; }
.mc-seg-initial { font-weight: 700; font-size: 1.05em; }

.mc-seg-icon { flex-shrink: 0; font-size: 1.125rem; }

/* App logo (DL-086) — smaller than desktop's 26px but still legible on a
   phone rail. */
.mc-seg-logo {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  object-fit: contain;
  border-radius: 5px;
}

.mc-seg-logo[src$="/grok-build.png"] { object-view-box: inset(16%); }

.mc-seg-label {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mc-live {
  position: absolute; right: 7px; top: 7px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #34d058;
  box-shadow: 0 0 6px rgba(52, 208, 88, 0.8);
}

.mc-live.approval { background: #ffc578; box-shadow: 0 0 0 2px #101827; }
.mc-seg.agent-waiting { color: #85eed6; }

.mc-live.agent-waiting {
  width: 12px;
  height: 12px;
  box-shadow: 0 0 10px rgba(34, 197, 94, 0.9), 0 0 0 3px rgba(34, 197, 94, 0.35);
  animation: mc-live-waiting-pulse 1.2s ease-in-out infinite;
}

@keyframes mc-live-waiting-pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.75; transform: scale(1.5); }
}

/* DL-082 — directional dissolve on the scene segments (same technique as
   the desktop pill rail): 250%-wide mask gradients swept via
   mask-position; `next` travels L→R, `prev` R→L; the outgoing segment
   re-forms as the now-inactive button, cancelled swipes wipe back. */
.mc-scene-rail.wipe-next .mc-seg.seg-sweep-out {
  animation: seg-wipe-out-next 0.55s var(--ease-io) both;
}
.mc-scene-rail.wipe-next .mc-seg.seg-sweep-in {
  animation: seg-wipe-in-next 0.4s var(--ease-out) 0.05s both;
}
.mc-scene-rail.wipe-next .mc-seg.seg-sweep-back {
  animation: seg-wipe-back-next 0.28s var(--ease-out) both;
}
.mc-scene-rail.wipe-prev .mc-seg.seg-sweep-out {
  animation: seg-wipe-out-prev 0.55s var(--ease-io) both;
}
.mc-scene-rail.wipe-prev .mc-seg.seg-sweep-in {
  animation: seg-wipe-in-prev 0.4s var(--ease-out) 0.05s both;
}
.mc-scene-rail.wipe-prev .mc-seg.seg-sweep-back {
  animation: seg-wipe-back-prev 0.28s var(--ease-out) both;
}

@keyframes seg-wipe-out-next {
  0% {
    -webkit-mask-image: linear-gradient(to right, transparent 0%, transparent 42%, #000 58%, #000 100%);
    mask-image: linear-gradient(to right, transparent 0%, transparent 42%, #000 58%, #000 100%);
    -webkit-mask-size: 250% 100%;
    mask-size: 250% 100%;
    -webkit-mask-position: var(--sweep-from, 100%) 0;
    mask-position: var(--sweep-from, 100%) 0;
    opacity: var(--sweep-from-op, 1);
  }
  42% {
    -webkit-mask-position: 0% 0;
    mask-position: 0% 0;
    opacity: 0;
  }
  55% {
    -webkit-mask-image: linear-gradient(to right, #000 0%, #000 42%, transparent 58%, transparent 100%);
    mask-image: linear-gradient(to right, #000 0%, #000 42%, transparent 58%, transparent 100%);
    -webkit-mask-position: 100% 0;
    mask-position: 100% 0;
    opacity: 0;
  }
  100% {
    -webkit-mask-position: 0% 0;
    mask-position: 0% 0;
    opacity: 1;
  }
}
@keyframes seg-wipe-in-next {
  0% {
    -webkit-mask-image: linear-gradient(to right, #000 0%, #000 42%, transparent 58%, transparent 100%);
    mask-image: linear-gradient(to right, #000 0%, #000 42%, transparent 58%, transparent 100%);
    -webkit-mask-size: 250% 100%;
    mask-size: 250% 100%;
    -webkit-mask-position: 100% 0;
    mask-position: 100% 0;
    opacity: 0;
  }
  100% {
    -webkit-mask-position: 0% 0;
    mask-position: 0% 0;
    opacity: 1;
  }
}
@keyframes seg-wipe-back-next {
  0% {
    -webkit-mask-image: linear-gradient(to right, transparent 0%, transparent 42%, #000 58%, #000 100%);
    mask-image: linear-gradient(to right, transparent 0%, transparent 42%, #000 58%, #000 100%);
    -webkit-mask-size: 250% 100%;
    mask-size: 250% 100%;
    -webkit-mask-position: var(--sweep-from, 100%) 0;
    mask-position: var(--sweep-from, 100%) 0;
    opacity: var(--sweep-from-op, 1);
  }
  100% {
    -webkit-mask-position: 100% 0;
    mask-position: 100% 0;
    opacity: 1;
  }
}
@keyframes seg-wipe-out-prev {
  0% {
    -webkit-mask-image: linear-gradient(to right, #000 0%, #000 42%, transparent 58%, transparent 100%);
    mask-image: linear-gradient(to right, #000 0%, #000 42%, transparent 58%, transparent 100%);
    -webkit-mask-size: 250% 100%;
    mask-size: 250% 100%;
    -webkit-mask-position: var(--sweep-from, 0%) 0;
    mask-position: var(--sweep-from, 0%) 0;
    opacity: var(--sweep-from-op, 1);
  }
  42% {
    -webkit-mask-position: 100% 0;
    mask-position: 100% 0;
    opacity: 0;
  }
  55% {
    -webkit-mask-image: linear-gradient(to right, transparent 0%, transparent 42%, #000 58%, #000 100%);
    mask-image: linear-gradient(to right, transparent 0%, transparent 42%, #000 58%, #000 100%);
    -webkit-mask-position: 0% 0;
    mask-position: 0% 0;
    opacity: 0;
  }
  100% {
    -webkit-mask-position: 100% 0;
    mask-position: 100% 0;
    opacity: 1;
  }
}
@keyframes seg-wipe-in-prev {
  0% {
    -webkit-mask-image: linear-gradient(to right, transparent 0%, transparent 42%, #000 58%, #000 100%);
    mask-image: linear-gradient(to right, transparent 0%, transparent 42%, #000 58%, #000 100%);
    -webkit-mask-size: 250% 100%;
    mask-size: 250% 100%;
    -webkit-mask-position: 0% 0;
    mask-position: 0% 0;
    opacity: 0;
  }
  100% {
    -webkit-mask-position: 100% 0;
    mask-position: 100% 0;
    opacity: 1;
  }
}
@keyframes seg-wipe-back-prev {
  0% {
    -webkit-mask-image: linear-gradient(to right, #000 0%, #000 42%, transparent 58%, transparent 100%);
    mask-image: linear-gradient(to right, #000 0%, #000 42%, transparent 58%, transparent 100%);
    -webkit-mask-size: 250% 100%;
    mask-size: 250% 100%;
    -webkit-mask-position: var(--sweep-from, 0%) 0;
    mask-position: var(--sweep-from, 0%) 0;
    opacity: var(--sweep-from-op, 1);
  }
  100% {
    -webkit-mask-position: 0% 0;
    mask-position: 0% 0;
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .mc-seg.agent-waiting { animation: none; }
  .mc-live.agent-waiting { animation: none; }
  .mc-seg.seg-sweep-out,
  .mc-seg.seg-sweep-in,
  .mc-seg.seg-sweep-back { animation: none; }
}

/* --- Page steppers --------------------------------------------------------- */
.mc-pages {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 2px;
}
.mc-page-btn {
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.85);
  font-size: clamp(0.8rem, 0.6rem + 0.8vw, 1rem);
  cursor: pointer;
}
.mc-page-btn:active { transform: scale(0.94); }
.mc-page-ind {
  min-width: 34px;
  text-align: center;
  font-size: clamp(0.68rem, 0.55rem + 0.7vw, 0.85rem);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: rgba(255, 255, 255, 0.6);
}

/* --- Fullscreen (promoted out of the overflow menu, DL-067) --------------- */
.mc-fullscreen-wrap {
  position: relative;
  flex: 0 0 auto;
}

.mc-fullscreen-callout {
  position: absolute;
  top: calc(100% + 10px);
  right: -6px;
  z-index: 61;
  /* Its own width: inside the 44px button wrapper WebKit shrank it into a
     9-line tower (DL-011). */
  width: max-content;
  max-width: min(260px, 80vw);
  padding: 6px 12px;
  border-radius: 10px;
  background: #1f6fd1;
  color: #fff;
  font-size: clamp(0.68rem, 0.55rem + 0.6vw, 0.8rem);
  font-weight: 600;
  white-space: normal;
  box-shadow: 0 8px 20px rgba(31, 111, 209, 0.5);
  animation: mc-fullscreen-callout-fade 6s ease forwards;
  pointer-events: none;
}
.mc-fullscreen-callout-arrow {
  position: absolute;
  top: -5px;
  right: 14px;
  width: 10px;
  height: 10px;
  background: #1f6fd1;
  transform: rotate(45deg);
}

@keyframes mc-fullscreen-callout-fade {
  0%, 75% { opacity: 1; transform: translateY(0); }
  100% { opacity: 0; transform: translateY(-4px); }
}


.mc-fullscreen-btn {
  flex: 0 0 auto;
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.85);
  font-size: clamp(0.85rem, 0.65rem + 0.9vw, 1.05rem);
  cursor: pointer;
}
.mc-fullscreen-btn:active { transform: scale(0.94); }

.mc-fullscreen-btn.mc-suggest {
  border-color: #1f6fd1;
  background: rgba(31, 111, 209, 0.28);
  color: #fff;
  animation: mc-fullscreen-pulse 1.6s ease-in-out infinite;
}

@keyframes mc-fullscreen-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(31, 111, 209, 0.55); }
  50% { box-shadow: 0 0 0 8px rgba(31, 111, 209, 0); }
}

/* --- Overflow menu ---------------------------------------------------------- */
.mc-more-wrap { position: relative; flex: 0 0 auto; }
.mc-style-btn {
  flex: none; width: 44px; height: 44px; border-radius: 14px;
  background: linear-gradient(145deg, #283a4c, #1b2338);
  color: #8cf0d6; font-size: 1.0625rem; border: 1px solid #9bffe93d;
}
.mc-style-btn:active { filter: brightness(1.4); }
.mc-look-name { margin-left: auto; color: #8cf0d6; font-size: .85em; }
.mc-more-btn {
  position: relative;
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.85);
  font-size: clamp(0.85rem, 0.65rem + 0.9vw, 1.05rem);
  cursor: pointer;
}
.mc-more-btn:active { transform: scale(0.94); }

/* Something needs you (permission prompt / prompted idle agent): a dot on
   the menu button, and the count next to Mission Control inside it. */
.mc-more-badge {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #f5a524;
  box-shadow: 0 0 0 2px rgba(24, 24, 40, 0.92);
}
.mc-menu-count {
  margin-left: auto;
  min-width: 22px;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(245, 165, 36, 0.2);
  color: #ffd89e;
  font-size: 0.8rem;
  font-weight: 700;
  text-align: center;
}

.mc-menu {
  max-height: calc(100dvh - 86px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
  overflow-y: auto;
  overscroll-behavior: contain;
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  min-width: 176px;
  /* Room for "Keep screen on: On" on one line (DL-011). */
  width: max-content;
  max-width: min(320px, calc(100vw - 16px));
  padding: 6px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(24, 24, 40, 0.92);
  -webkit-backdrop-filter: blur(18px);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
  z-index: 60;
}
.mc-menu-item {
  width: 100%;
  min-height: 44px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: rgba(255, 255, 255, 0.88);
  font-size: clamp(0.78rem, 0.65rem + 0.7vw, 0.95rem);
  font-weight: 500;
  text-align: left;
  cursor: pointer;
}
.mc-menu-item:active { background: rgba(255, 255, 255, 0.1); }
.mc-menu-item > svg { width: 16px; color: rgba(255, 255, 255, 0.6); }
.mc-menu-label { display: flex; flex-direction: column; gap: 2px; }
.mc-menu-hint { font-size: 0.7rem; font-weight: 400; color: rgba(255, 255, 255, 0.5); }
.mc-menu-danger { color: #ff8a80; }
.mc-menu-danger > svg { color: #ff8a80; }

/* --- Exit confirmation -------------------------------------------------------- */
.mc-confirm-overlay {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.6);
  -webkit-backdrop-filter: blur(4px);
  backdrop-filter: blur(4px);
}
.mc-confirm-dialog {
  min-width: 260px;
  max-width: 340px;
  padding: 24px;
  border-radius: 18px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(24, 24, 40, 0.96);
  text-align: center;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.6);
}
.mc-confirm-icon {
  width: 48px;
  height: 48px;
  margin: 0 auto 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: rgba(255, 82, 82, 0.15);
  color: #ff8a80;
  font-size: clamp(1rem, 0.8rem + 1vw, 1.3rem);
}
.mc-confirm-dialog h3 {
  margin: 0 0 6px;
  font-size: clamp(0.95rem, 0.8rem + 0.8vw, 1.15rem);
  color: #fff;
}
.mc-confirm-dialog p {
  margin: 0 0 18px;
  font-size: clamp(0.75rem, 0.65rem + 0.6vw, 0.9rem);
  color: rgba(255, 255, 255, 0.6);
}
.mc-confirm-actions { display: flex; gap: 10px; justify-content: center; }
.mc-confirm-btn {
  min-height: 44px;
  min-width: 96px;
  padding: 10px 18px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.85);
  font-size: clamp(0.78rem, 0.65rem + 0.7vw, 0.95rem);
  font-weight: 600;
  cursor: pointer;
}
.mc-confirm-btn:active { transform: scale(0.96); }
.mc-confirm-danger {
  background: rgba(255, 82, 82, 0.18);
  border-color: rgba(255, 82, 82, 0.4);
  color: #ff8a80;
}

@media (prefers-reduced-motion: reduce) {
  .mc-fullscreen-btn.mc-suggest { animation: none !important; }
  .mc-fullscreen-callout { animation: none !important; opacity: 1; }
}

.mc-menu-version {
  margin: 4px 0 0;
  padding: 8px 12px 4px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 0.72rem;
  letter-spacing: 0.03em;
  color: rgba(255, 255, 255, 0.45);
}

.mc-footer {
  order: 1; display: flex; align-items: center; flex: none; z-index: 35;
  padding: 0 8px env(safe-area-inset-bottom);
  color: #f4f7ff; background: #0e1524ed; border-top: 1px solid #839abd42;
}
/* Bleed the paint to the glass edges. The phone's safe-area padding stays
   in the controls' hit boxes and the deck keeps its own inset. */
.mobile-chrome:not(.rail-hidden), .mc-footer {
  margin-left: calc(-1 * var(--deck-left, 0px));
  margin-right: calc(-1 * var(--deck-right, 0px));
  padding-left: calc(var(--deck-left, 0px) + 8px);
  padding-right: calc(var(--deck-right, 0px) + 8px);
}
.mobile-chrome:not(.rail-hidden) { padding-left: calc(var(--deck-left, 0px) + 12px); }
.mc-host, .mc-attention {
  display: flex; align-items: center; gap: 8px; font-size: 0.875rem;
}
.mc-host { flex: 1; min-width: 0; }
.mc-host strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mc-host > svg { color: #a9bfdb; }
.mc-host span { color: #72ecd0; font-size: 0.8125rem; }
.mc-host span::before { content: ''; display: inline-block; width: 7px; height: 7px; margin-right: 5px; border-radius: 50%; background: currentColor; }
.mc-host span.offline { color: #ffca83; }
.mc-attention, .mc-all, .mc-list button {
  background: #1c2940; color: #d1def4; border: none; min-height: 44px;
  padding: 0 10px; border-radius: 14px; min-width: 44px;
}
.mc-attention { background: #ffcb8220; color: #ffc776; font-weight: 650; gap: 5px; }
.mc-all { width: 44px; flex: none; }
.mc-list {
  width: min(94vw, 440px); max-height: 84dvh; overflow-y: auto; margin: auto;
  padding: 0 12px 12px; background: #121d30; color: #f3f6ff; border-radius: 20px;
  border: 1px solid #35455f; overscroll-behavior: contain;
}
.mc-alerts :deep(.agent-waiting-dock), .mc-alerts :deep(.agent-waiting-snooze) {
  position: static; transform: none; flex-wrap: wrap; align-items: center;
  white-space: normal; box-shadow: none; max-width: 100%; border-radius: 14px; margin: 6px auto;
}
.mc-alerts :deep(.dock-chip) { max-width: 100%; box-shadow: none; }
.mc-alerts :deep(.dock-inbox) { display: none; }
.mc-alerts :deep(.snooze-label) { flex: 1 1 70%; }
.mc-alerts :deep(.snooze-btn) { padding: 6px 10px; }
.mc-list::backdrop { background: #070b18aa; }
.mc-list div, .mc-list button { display: flex; gap: 12px; align-items: center; font-size: 0.9375rem; }
.mc-list div { position: sticky; top: 0; padding: 8px; background: inherit; justify-content: space-between; }
.mc-list > button { width: 100%; min-height: 52px; margin-top: 4px; text-align: left; }
.mc-list span { flex: 1; overflow-wrap: anywhere; }
.mc-list [aria-current=true] { color: #78ecd5; background: #284255; }
@media (orientation: landscape) {
  .mc-scene-rail { --scene-min: 122px; }
  .mc-seg { min-height: 44px; flex-direction: row; gap: 7px; font-size: 0.8125rem; padding: 4px 9px; }
  .mc-seg-label { min-width: 0; white-space: normal; line-height: 1.1; overflow-wrap: anywhere; }
}
@media (max-width: 519px) {
  .mc-attention span, .mobile-chrome:has(.mc-pages) .mc-host strong { display: none; }
  .mobile-chrome { gap: 4px; }
}
@media (max-width: 369px) {
  .mc-host svg, .mobile-chrome:has(.mc-pages) .mc-host { display: none; }
  .mc-host { gap: 3px; }
  .mc-scene-rail { --scene-min: 70px; }
  .mc-seg { font-size: 0.6875rem; }
}
@media (orientation: landscape) and (max-height: 560px) {
  .mobile-chrome { height: 48px; padding-block: 2px; }
  .mc-scene-rail { padding-block: 3px; }
  .mc-glider { top: 3px; bottom: 3px; }
}
@media (orientation: landscape) and (min-width: 650px) and (max-height: 560px) {
  .mc-menu {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    width: min(600px, calc(100vw - 24px - var(--deck-left, 0px) - var(--deck-right, 0px)));
    max-width: none;
    gap: 4px;
    background: #111b2df7;
    box-sizing: border-box;
  }
  .mc-menu-item { background: #ffffff09; min-width: 0; text-align: left; }
  .mc-menu-item:active { background: #ffffff20; }
  .mc-menu-item > svg { flex-shrink: 0; }
  .mc-menu-version, .mc-alerts { grid-column: 1 / -1; }
  .mc-alerts:not(:has(*)) { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .mc-glider { transition: none; }
}
</style>
