import { defineStore } from 'pinia'
import { ref, computed, watch, nextTick } from 'vue'
import type { ServerConfig } from '@/types'
import apiClient from '@/api/client'
import { useAppIntegrations, setAppIntegrations, useAutoSceneSwitching, setAutoSceneSwitching } from '@/composables/useAppIntegrations'
import type { AppIntegration } from '@/types'
import socketClient from '@/api/socket'
import { useDeviceClass } from '@/composables/useDeviceClass'
import { useDevicePrefs } from '@/services/devicePrefs'
import { DEFAULT_BACKGROUND_ID, DEFAULT_SCREENSAVER_BACKGROUND_ID, FACTORY_BACKGROUND_ID } from '@/data/backgrounds'
import {
  defaultScreensaverLayout,
  normalizeScreensaverLayout,
  type ScreensaverLayout,
} from '@/utils/screensaverLayout'

const SETTINGS_STORAGE_KEY = 'vdock_settings'
const SETTINGS_DELTA_KEY = 'vdock_settings_delta'
const SETTINGS_BROADCAST_CHANNEL = 'vdock-settings-sync'
const SERVER_SYNC_DELAY_MS = 400

export interface LegacyBackgroundFields {
  background?: string
  backgroundPreference?: string
  dashboardBackground?: string
}

/**
 * Resolve the single `background` value from stored settings.
 *
 * `backgroundPreference` and `dashboardBackground` were mutually exclusive —
 * SettingsView reset one whenever the other changed — so at most one of them
 * can hold a real selection and the migration is lossless.
 */
export function migrateBackground(settings: LegacyBackgroundFields): string {
  if (typeof settings.background === 'string' && settings.background) return settings.background
  const pref = settings.backgroundPreference
  if (typeof pref === 'string' && pref && pref !== 'none') return pref
  const legacy = settings.dashboardBackground
  return typeof legacy === 'string' && legacy ? legacy : DEFAULT_BACKGROUND_ID
}

export type RobotMood = 'funny' | 'grumpy' | 'sarcastic' | 'sweet' | 'random'
export interface RobotReactTo { agent: boolean; music: boolean; system: boolean; ambient: boolean }
export const ROBOT_MOODS: readonly RobotMood[] = ['funny', 'grumpy', 'sarcastic', 'sweet', 'random']

/** DL-153: any missing/non-boolean group falls back to on. */
export function sanitizeRobotReactTo(v: unknown): RobotReactTo {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const pick = (k: keyof RobotReactTo) => (typeof o[k] === 'boolean' ? (o[k] as boolean) : true)
  return { agent: pick('agent'), music: pick('music'), system: pick('system'), ambient: pick('ambient') }
}

/**
 * Factory defaults for user-adjustable settings. Single source of truth —
 * reset buttons in Settings → Appearance restore these values (DL-028).
 */
export const SETTINGS_DEFAULTS = {
  buttonSize: 1.0,
  buttonTransparency: 0,
  showLabels: true,
  showTooltips: true,
  animationsEnabled: true,
  editModeWiggle: false,
  tiltEffectEnabled: false,
  dockedSidebarEnabled: true,
  dockedSidebarWidth: 190,
  dockedButtonHeight: 84,
  background: FACTORY_BACKGROUND_ID,
  toastLevel: 'errors-only' as const,
  touchMode: 'normal' as const,
  buttonDefaultAnimation: 'none',
  buttonDefaultIconLoop: 'swing',
  buttonDefaultEffect: 'none',
  screensaverTimeout: 120,
  // DL-098: fresh installs get the glanceable set — clock (its own flag),
  // weather, news, markets. Sports and world clock stay available, off by
  // default; persisted lists always win for existing users.
  screensaverWidgets: ['weather', 'news', 'market'],
  screensaverClockEnabled: true,
  clock24h: false,
  confirmCodeActions: true,
  screensaverWeatherSize: 100,
  screensaverWidgetSize: 100,
  screensaverBackground: DEFAULT_SCREENSAVER_BACKGROUND_ID,
  screensaverStyle: 'widgets' as const,
  screensaverShuffleMinutes: 5,
  // DL-153 robot buddy saver.
  robotMood: 'funny' as RobotMood,
  robotFaceSide: 'left' as 'left' | 'right',
  robotQuips: true,
  robotReactTo: { agent: true, music: true, system: true, ambient: true } as RobotReactTo,
  spectrumSkin: 'winamp',
  spectrumShuffle: false,
  spectrumShuffleMinutes: 10,
  spectrumMediaBar: true,
  screensaverSpectrumWidgets: false,
  dashboardFont: 'default' as const,
  appScanningEnabled: false,
  agentAlertsEnabled: true,
  agentWaitingGlowEnabled: true,
  dayMode: 'off' as 'off' | 'on' | 'auto',
  sceneBarAutoHideSeconds: 0,
  agentWaitingGlowStyle: 'flash' as const,
  agentSnoozeEnabled: true,
  agentSnoozeMinutes: 3,
  agentWaitingDockEnabled: true,
  missionControlEnabled: true,
  agentAutoFocusScene: true,
  agentToastIdle: false,
  agentToastPermission: false,
  agentToastWorking: false,
  agentAlertSound: false,
  autoSceneClaudeInCursor: true,
  mcpEnabled: true,
  tutorialCompleted: false,
  activeProfileId: null as string | null,
  pressSoundEnabled: true,
  pressSoundStyle: 'click' as const,
  newsFeeds: '',
  sportsFeeds: '',
  newsRotateSeconds: 8,
  marketTickers: '',
  worldClockTimezones: '',
} as const

// DL-101: the pre-DL-098 screensaver default — all five optional widgets.
// Still present verbatim in settings files written before the slim default
// shipped; `applySettingsFromRemote` upgrades it only when the file provably
// predates the clock flag (see below), so the swap is one-shot.
const LEGACY_SCREENSAVER_WIDGETS = ['weather', 'news', 'sports', 'market', 'worldclock']

/** True only when the stored screensaver keys are all still the untouched
 *  pre-DL-098 values — flag absent, widget list set-equal to the legacy five,
 *  layout absent or factory-default. Any customization fails the check. */
function isUntouchedLegacyScreensaver(settings: Partial<PersistedUserSettings>): boolean {
  const widgets = settings.screensaverWidgets
  if (!Array.isArray(widgets)
      || widgets.length !== LEGACY_SCREENSAVER_WIDGETS.length
      || !widgets.every((w) => LEGACY_SCREENSAVER_WIDGETS.includes(w))) {
    return false
  }
  const layout = settings.screensaverLayout
  if (layout !== undefined
      && JSON.stringify(normalizeScreensaverLayout(layout)) !== JSON.stringify(defaultScreensaverLayout())) {
    return false
  }
  return true
}

export interface PersistedUserSettings {
  buttonSize: number
  buttonTransparency: number
  showLabels: boolean
  showTooltips: boolean
  animationsEnabled: boolean
  editModeWiggle: boolean
  tiltEffectEnabled: boolean
  dockedSidebarEnabled: boolean
  dockedSidebarWidth: number
  dockedButtonHeight: number
  background: string
  uiBrightness: number
  toastLevel: 'all' | 'errors-only' | 'off'
  /**
   * DL-076 follow-up: 'all' was the factory default until Sep 2026, so every
   * persisted blob written since carries it — deliberately chosen or not.
   * An unmarked 'all' is migrated to 'errors-only' once; the marker is what
   * lets a deliberate post-migration "All" pick stick.
   */
  toastLevelMigrated: boolean
  touchMode: 'normal' | 'touch-friendly' | 'tablet'
  minimumTouchTargetSize: number
  defaultGridRows: number
  defaultGridCols: number
  openSettingsInNewTab: boolean
  recentActions: string[]
  weatherLocationMode: 'auto' | 'manual'
  weatherManualCity: string
  screensaverTimeout: number
  autoCloseLauncher: boolean
  buttonDefaultAnimation: string
  buttonDefaultIconLoop: string
  buttonDefaultEffect: string
  screensaverWidgets: string[]
  /**
   * DL-098: the clock is toggleable via its own flag rather than a
   * `screensaverWidgets` entry — saved lists written before it existed
   * never contained 'clock', so gating on the array would hide the clock
   * for every existing user, and "turned off" vs "old payload" would be
   * indistinguishable there.
   */
  screensaverClockEnabled: boolean
  /** Force every locale-driven clock to 24-hour (false = follow the device locale). */
  clock24h: boolean
  /** DL-165: ask "Are you sure?" before push / commit / merge style button actions. */
  confirmCodeActions: boolean
  screensaverWeatherSize: number
  newsApiKey: string
  newsFeeds: string
  sportsFeeds: string
  newsRotateSeconds: number
  marketApiKey: string
  marketTickers: string
  worldClockTimezones: string
  screensaverWidgetSize: number
  screensaverBackground: string
  /**
   * DL-123/125: what the idle timeout shows. 'widgets' is the classic
   * clock/weather/markets dashboard; 'spectrum' replaces the whole surface
   * with the fullscreen audio visualizer + media bar; 'stats' swaps in the
   * fullscreen system monitor.
   */
  screensaverStyle: 'widgets' | 'spectrum' | 'stats' | 'robot' | 'shuffle'
  /** DL-133: shuffle type rotation cadence, in minutes. */
  screensaverShuffleMinutes: number
  /** DL-153: robot saver personality, face side, quip bubbles, reaction groups. */
  robotMood: RobotMood
  robotFaceSide: 'left' | 'right'
  robotQuips: boolean
  robotReactTo: RobotReactTo
  /** Spectrum skin id — see services/spectrumSkins.ts registry. */
  spectrumSkin: string
  /** Ephemeral skin rotation while the spectrum saver is on. */
  spectrumShuffle: boolean
  spectrumShuffleMinutes: number
  /** Bottom transport pill inside the spectrum saver. */
  spectrumMediaBar: boolean
  /** DL-135: let the enabled info widgets overlay the spectrum stage. */
  screensaverSpectrumWidgets: boolean
  dashboardFont: 'default' | 'editorial' | 'mono'
  appScanningEnabled: boolean
  agentAlertsEnabled: boolean
  agentWaitingGlowEnabled: boolean
  dayMode: 'off' | 'on' | 'auto'
  sceneBarAutoHideSeconds: number
  agentWaitingGlowStyle: 'flash' | 'pulse' | 'orbit' | 'aurora' | 'sonar' | 'laser'
  agentSnoozeEnabled: boolean
  agentSnoozeMinutes: number
  agentWaitingDockEnabled: boolean
  /** Mission Control (all-sessions dialog + its entry points) on/off. */
  missionControlEnabled: boolean
  agentAutoFocusScene: boolean
  /** DL-165: pop a toast when an AI agent goes idle (finished, waiting for you) / needs permission / starts working. */
  agentToastIdle: boolean
  agentToastPermission: boolean
  agentToastWorking: boolean
  /** Chime + vibration when an agent needs permission or finishes and waits for you. */
  agentAlertSound: boolean
  /** DL-159: Cursor in front + a live Claude CLI session → the Claude scene. */
  autoSceneClaudeInCursor: boolean
  /** App->scene links + auto-switch toggle; shared across windows via the server. */
  appIntegrations?: AppIntegration[]
  autoSceneSwitching?: boolean
  mcpEnabled: boolean
  tutorialCompleted: boolean
  /**
   * Id of the profile most recently loaded on ANY window/device connected to
   * this backend — server-persisted (not localStorage) so a phone that
   * connects for the first time lands on the same profile the desktop is
   * already using instead of falling back to "first profile in the list"
   * or, worse, bootstrapping a brand new one. See DL-061 follow-up.
   */
  activeProfileId: string | null
  pressSoundEnabled: boolean
  pressSoundStyle: 'click' | 'blip' | 'pop' | 'none'
  screensaverLayout: ScreensaverLayout
  /** DL-142: independent layout for the Spectrum saver's widget overlay.
   *  null = never customised → falls back to `screensaverLayout`. */
  screensaverSpectrumLayout: ScreensaverLayout | null
}

export const useSettingsStore = defineStore('settings', () => {
  const currentTheme = ref('dark')
  const serverConfig = ref<ServerConfig | null>(null)
  
  const windowPinned = ref(false)
  const windowPosition = ref<{ x: number; y: number } | null>(null)
  const windowDocked = ref<'none' | 'left' | 'right' | 'top' | 'bottom'>('none')
  const alwaysOnTop = ref(false)
  
  const buttonSize = ref(1.0)
  // Percent the deck buttons are see-through (0 = solid). Lets a background
  // animation show through the buttons; rendered via --deck-btn-opacity so
  // per-button opacity still multiplies on top.
  const buttonTransparency = ref(0)
  const showLabels = ref(true)
  const showTooltips = ref(true)
  const animationsEnabled = ref(true)
  // Off by default — the iOS-style jiggle annoyed on the small touch panel;
  // the drag-handle dot already marks edit mode. Opt-in via Settings.
  const editModeWiggle = ref(false)
  const tiltEffectEnabled = ref(false)
  const dockedSidebarEnabled = ref(true)
  const dockedSidebarWidth = ref(190)
  // Independent of width so docked buttons don't have to be square — a tall
  // sidebar of wide-but-short buttons is far easier to hit on small touch panels.
  const dockedButtonHeight = ref(84)
  const background = ref<string>(FACTORY_BACKGROUND_ID)
  const uiBrightness = ref(100)
  // Ephemeral UI state (not persisted/synced): whether the auto-hiding header
  // is currently shown. Starts closed — the deck launches full-grid and the
  // corner FAB reveals it on demand (and arms the 5s auto-hide). Each
  // window/tab manages its own header visibility independently — this must
  // never be part of the cross-window settings sync or server persistence,
  // otherwise one window's auto-hide timer would force the header closed
  // (and unable to reopen) in every other connected window.
  const showHeader = ref(false)
  const toastLevel = ref<'all' | 'errors-only' | 'off'>('errors-only')
  // DL-076 follow-up: write-once marker — set when an unmarked persisted 'all'
  // is migrated to 'errors-only'. Monotonic: applying a false is meaningless.
  const toastLevelMigrated = ref(false)
  
  const touchMode = ref<'normal' | 'touch-friendly' | 'tablet'>('normal')
  const minimumTouchTargetSize = ref(44)
  // DL-147: phones/tablets scale from a device-local pref (auto: phone 1.0,
  // tablet 1.5) so they neither read nor write the shared `touchMode`;
  // desktop and the panel keep using the shared value unchanged.
  const { deviceClass } = useDeviceClass()
  const devicePrefs = useDevicePrefs()
  const usesDeviceTouchScale = computed(
    () => deviceClass.value === 'phone' || deviceClass.value === 'tablet'
  )
  const effectiveTouchMode = computed<'normal' | 'touch-friendly' | 'tablet'>(() => {
    if (!usesDeviceTouchScale.value) return touchMode.value
    if (devicePrefs.touchMode !== 'auto') return devicePrefs.touchMode
    return deviceClass.value === 'tablet' ? 'touch-friendly' : 'normal'
  })
  const touchModeMultiplier = computed(() => {
    switch (effectiveTouchMode.value) {
      case 'normal':
        return 1.0
      case 'touch-friendly':
        return 1.5
      case 'tablet':
        return 2.0
      default:
        return 1.0
    }
  })
  
  const defaultGridRows = ref(3)
  const defaultGridCols = ref(3)

  const openSettingsInNewTab = ref(true)
  const autoCloseLauncher = ref(true)

  const recentActions = ref<string[]>([])
  const maxRecentActions = 10

  const weatherLocationMode = ref<'auto' | 'manual'>('auto')
  const weatherManualCity = ref('')
  const screensaverTimeout = ref(120)

  const buttonDefaultAnimation = ref('none')
  // Swing on by default so new buttons feel alive out of the box; users can
  // still turn it off per-button or change the app-wide default in Settings.
  const buttonDefaultIconLoop = ref('swing')
  const buttonDefaultEffect = ref('none')

  // Fresh installs get the glanceable set; persisted
  // choices always win over this default.
  const screensaverWidgets = ref<string[]>([...SETTINGS_DEFAULTS.screensaverWidgets])
  // The clock sits outside the widgets array (DL-098) — see the interface
  // comment above for why it can't share the list.
  const screensaverClockEnabled = ref(true)
  const clock24h = ref(false)
  const confirmCodeActions = ref(true)
  // Percentage scale for the screensaver's corner weather pill. 100 keeps the
  // desktop-size rendering; small touch panels push it up for glanceability.
  const screensaverWeatherSize = ref(100)
  const newsApiKey = ref('')
  // RSS/Atom feed URLs, one per line. Blank uses the backend defaults.
  const newsFeeds = ref('')
  // Sports headlines feeds, one per line. Blank uses the built-in sports
  // sources (ESPN, BBC Sport, Sky Sports) from the frontend defaults.
  const sportsFeeds = ref('')
  const newsRotateSeconds = ref(8)
  const marketApiKey = ref('')
  // Comma-separated symbols shown on the screensaver market chip — stocks
  // (AAPL, MSFT) and crypto tickers (BTC, ETH) can be mixed freely.
  const marketTickers = ref('')
  // World clock entries, comma- or newline-separated: "Label=IANA/Zone" or a
  // bare IANA zone or common city name. Blank uses the built-in defaults.
  const worldClockTimezones = ref('')
  // Percentage scale for the screensaver news/market/clock widget text.
  const screensaverWidgetSize = ref(100)
  // 'default' keeps the classic dark look; any other catalog id or uploaded
  // image URL paints behind the screensaver widgets.
  const screensaverBackground = ref<string>(DEFAULT_SCREENSAVER_BACKGROUND_ID)
  // DL-123 spectrum screensaver mode + skin/shuffle/media-bar prefs.
  const screensaverStyle = ref<'widgets' | 'spectrum' | 'stats' | 'robot' | 'shuffle'>('widgets')
  const screensaverShuffleMinutes = ref(5)
  const robotMood = ref<RobotMood>(SETTINGS_DEFAULTS.robotMood)
  const robotFaceSide = ref<'left' | 'right'>(SETTINGS_DEFAULTS.robotFaceSide)
  const robotQuips = ref<boolean>(SETTINGS_DEFAULTS.robotQuips)
  const robotReactTo = ref<RobotReactTo>({ ...SETTINGS_DEFAULTS.robotReactTo })
  const spectrumSkin = ref<string>('winamp')
  const spectrumShuffle = ref(false)
  const spectrumShuffleMinutes = ref(10)
  const spectrumMediaBar = ref(true)
  // DL-135: info widgets can overlay the spectrum stage — opt-in so
  // existing spectrum users keep a clean viz.
  const screensaverSpectrumWidgets = ref(false)
  const dashboardFont = ref<'default' | 'editorial' | 'mono'>('default')
  const appScanningEnabled = ref(false)
  const agentAlertsEnabled = ref(true)
  // Edge-glow on agent scenes while a session sits idle (DL-080).
  const agentWaitingGlowEnabled = ref(true)
  const dayMode = ref<'off' | 'on' | 'auto'>('off')
  const sceneBarAutoHideSeconds = ref(0)
  // Frame style for the waiting alert — flash double-blinks, pulse breathes
  // softly, orbit runs the travelling comet (DL-080 follow-up #2).
  const agentWaitingGlowStyle = ref<'flash' | 'pulse' | 'orbit' | 'aurora' | 'sonar' | 'laser'>('flash')
  const agentSnoozeEnabled = ref(true)
  const agentSnoozeMinutes = ref(3)
  const agentWaitingDockEnabled = ref(true)
  const missionControlEnabled = ref(true)
  const agentAutoFocusScene = ref(true)
  const agentToastIdle = ref(false)
  const agentToastPermission = ref(false)
  const agentToastWorking = ref(false)
  const agentAlertSound = ref(false)
  const autoSceneClaudeInCursor = ref(true)
  const mcpEnabled = ref(true)
  // Persisted onboarding flag — true once the tour is finished or skipped.
  // Server-backed (not localStorage) so it survives cache clears and is
  // shared by every window/device on this backend.
  const tutorialCompleted = ref(false)
  // Server-persisted so every window/device loads the same profile — see
  // the `PersistedUserSettings.activeProfileId` doc comment above.
  const activeProfileId = ref<string | null>(null)
  // Physical-feel feedback: a WebAudio tick on every button press.
  // 'none' keeps the toggle semantics (enabled but silent) simple.
  const pressSoundEnabled = ref(true)
  const pressSoundStyle = ref<'click' | 'blip' | 'pop' | 'none'>('click')
  // Widget positions/scales in viewport percent (center-anchored). Edited via
  // the live layout editor reached from Settings -> Screensaver.
  const screensaverLayout = ref<ScreensaverLayout>(defaultScreensaverLayout())
  // DL-142: the Spectrum saver keeps its own arrangement; null until the
  // editor saves one, so existing users see no change on upgrade.
  const screensaverSpectrumLayout = ref<ScreensaverLayout | null>(null)

  /** Writes the layout belonging to one saver type (DL-142). */
  function setScreensaverLayout(target: 'widgets' | 'spectrum', layout: ScreensaverLayout) {
    if (target === 'spectrum') screensaverSpectrumLayout.value = layout
    else screensaverLayout.value = layout
  }

  let serverSyncTimer: ReturnType<typeof setTimeout> | null = null
  let serverSyncInFlight: Promise<void> | null = null
  let serverSyncQueued = false
  let settingsLoadPromise: Promise<void> | null = null
  // DL-138: field-level sync. `persistedBaseline` is the last state this
  // client agreed on — seeded from the localStorage blob at boot, merged
  // with every server GET and remote apply, advanced by each save's diff.
  // PUTs and broadcasts carry only keys that differ from it, so a stale or
  // freshly-booted client can never push its untouched (default) values
  // over newer shared state. `serverSyncEnabled` gates both paths until
  // the first server GET resolves — before that we can't know which local
  // values are actually ours to propagate (the compact-device defaults
  // save at boot is exactly that case).
  let persistedBaseline: Record<string, unknown> = {}
  // Captured just before loadSettings() — every ref still at its factory
  // default. A key absent from the baseline counts as changed only when it
  // differs from this, so hydrating an old blob doesn't queue ~60 phantom
  // edits.
  let factoryDefaults: Record<string, unknown> = {}
  const pendingSyncKeys = new Set<string>()
  let serverSyncEnabled = false
  let isApplyingRemoteSettings = false
  let liveSyncInitialized = false
  let settingsBroadcastChannel: BroadcastChannel | null = null

  /**
   * Does applying `remote` actually change anything? Compares field by field
   * and only over keys the remote sent — a strict whole-payload JSON compare
   * reported every subset payload (sanitized server file, legacy peers) as
   * "different", so each delivery re-applied and re-saved every ref even when
   * no value changed. `background` is compared through migrateBackground so
   * legacy fields resolve the same way the apply does.
   */
  function remoteSettingsDiffer(
    current: PersistedUserSettings,
    remote: Partial<PersistedUserSettings> & LegacyBackgroundFields
  ): boolean {
    for (const key of Object.keys(remote) as (keyof PersistedUserSettings)[]) {
      if (
        key === 'background' ||
        key === 'backgroundPreference' ||
        key === 'dashboardBackground'
      ) {
        continue
      }
      const remoteValue = remote[key]
      const currentValue = current[key]
      if (remoteValue === undefined || currentValue === undefined) continue
      if (JSON.stringify(remoteValue) !== JSON.stringify(currentValue)) return true
    }
    if (
      remote.background !== undefined ||
      remote.backgroundPreference !== undefined ||
      remote.dashboardBackground !== undefined
    ) {
      if (migrateBackground(remote) !== current.background) return true
    }
    return false
  }

  async function applySettingsFromRemote(
    remoteSettings: Partial<PersistedUserSettings> & LegacyBackgroundFields
  ) {
    // DL-101: upgrade untouched pre-DL-098 screensaver settings to the slim
    // default (Clock + Weather + News + Markets). `screensaverClockEnabled`
    // was introduced by DL-098 — a stored payload without it was written by a
    // build that only knew the all-five widget list. The flag doubles as the
    // one-shot marker: after any save by a current build the key exists, so
    // this can never fire again — a user who later re-picks all five widgets
    // by choice keeps them. Runs before remoteSettingsDiffer so a local state
    // that already equals the legacy remote still gets migrated.
    if (remoteSettings.screensaverClockEnabled === undefined
        && isUntouchedLegacyScreensaver(remoteSettings)) {
      remoteSettings = {
        ...remoteSettings,
        screensaverWidgets: [...SETTINGS_DEFAULTS.screensaverWidgets],
        screensaverClockEnabled: true,
      }
    }

    const currentSettings = buildSettingsPayload()
    // Remote keys are agreed state either way — merge them into the
    // baseline even when nothing differs, so a future diff never resends a
    // key this client never touched.
    persistedBaseline = { ...persistedBaseline, ...remoteSettings }
    if (!remoteSettingsDiffer(currentSettings, remoteSettings)) {
      return
    }

    isApplyingRemoteSettings = true
    try {
      applySettingsObject(remoteSettings)
      saveSettingsLocalOnly()
      applyTouchModeStyles()
      applyUIBrightnessFilter()
      applyButtonTransparency()
      // applySettingsObject() mutates every ref in one synchronous pass, but
      // the deep watch([...]) below (which calls saveSettings(), and would
      // re-broadcast) only runs on the NEXT microtask tick — not synchronously
      // with these assignments. Resetting the guard here, before that watcher
      // has actually fired, let it see isApplyingRemoteSettings as false and
      // broadcast this remote update straight back out, including to the
      // window that originally sent it — an echo that (with enough watched
      // fields / windows) can cascade into rapid back-and-forth updates that
      // look like flickering. Awaiting nextTick() keeps the guard up until
      // that watcher has actually run and observed it.
      await nextTick()
    } finally {
      isApplyingRemoteSettings = false
    }
  }

  function broadcastSettingsToOtherWindows(changed: Partial<PersistedUserSettings>) {
    settingsBroadcastChannel?.postMessage(changed)
    socketClient.broadcastSettingsChange(changed)
  }

  function buildSettingsPayload(): PersistedUserSettings {
    return {
      buttonSize: buttonSize.value,
      buttonTransparency: buttonTransparency.value,
      showLabels: showLabels.value,
      showTooltips: showTooltips.value,
      animationsEnabled: animationsEnabled.value,
      editModeWiggle: editModeWiggle.value,
      tiltEffectEnabled: tiltEffectEnabled.value,
      dockedSidebarEnabled: dockedSidebarEnabled.value,
      dockedSidebarWidth: dockedSidebarWidth.value,
      dockedButtonHeight: dockedButtonHeight.value,
      background: background.value,
      uiBrightness: uiBrightness.value,
      toastLevel: toastLevel.value,
      toastLevelMigrated: toastLevelMigrated.value,
      touchMode: touchMode.value,
      minimumTouchTargetSize: minimumTouchTargetSize.value,
      defaultGridRows: defaultGridRows.value,
      defaultGridCols: defaultGridCols.value,
      openSettingsInNewTab: openSettingsInNewTab.value,
      autoCloseLauncher: autoCloseLauncher.value,
      // Spread into a plain array: `recentActions.value` is a Vue-reactive
      // Proxy, which the structured clone algorithm used by
      // BroadcastChannel.postMessage() cannot clone (throws DataCloneError)
      // even when empty. This payload is broadcast on every settings change.
      recentActions: [...recentActions.value],
      weatherLocationMode: weatherLocationMode.value,
      weatherManualCity: weatherManualCity.value,
      screensaverTimeout: screensaverTimeout.value,
      buttonDefaultAnimation: buttonDefaultAnimation.value,
      buttonDefaultIconLoop: buttonDefaultIconLoop.value,
      buttonDefaultEffect: buttonDefaultEffect.value,
      // Spread for the same structured-clone reason as recentActions above.
      screensaverWidgets: [...screensaverWidgets.value],
      screensaverClockEnabled: screensaverClockEnabled.value,
      clock24h: clock24h.value,
      confirmCodeActions: confirmCodeActions.value,
      screensaverWeatherSize: screensaverWeatherSize.value,
      newsApiKey: newsApiKey.value,
      newsFeeds: newsFeeds.value,
      sportsFeeds: sportsFeeds.value,
      newsRotateSeconds: newsRotateSeconds.value,
      marketApiKey: marketApiKey.value,
      marketTickers: marketTickers.value,
      worldClockTimezones: worldClockTimezones.value,
      screensaverWidgetSize: screensaverWidgetSize.value,
      screensaverBackground: screensaverBackground.value,
      screensaverStyle: screensaverStyle.value,
      screensaverShuffleMinutes: screensaverShuffleMinutes.value,
      robotMood: robotMood.value,
      robotFaceSide: robotFaceSide.value,
      robotQuips: robotQuips.value,
      robotReactTo: { ...robotReactTo.value },
      spectrumSkin: spectrumSkin.value,
      spectrumShuffle: spectrumShuffle.value,
      spectrumShuffleMinutes: spectrumShuffleMinutes.value,
      spectrumMediaBar: spectrumMediaBar.value,
      screensaverSpectrumWidgets: screensaverSpectrumWidgets.value,
      dashboardFont: dashboardFont.value,
      appScanningEnabled: appScanningEnabled.value,
      agentAlertsEnabled: agentAlertsEnabled.value,
      agentWaitingGlowEnabled: agentWaitingGlowEnabled.value,
      dayMode: dayMode.value,
      sceneBarAutoHideSeconds: sceneBarAutoHideSeconds.value,
      agentWaitingGlowStyle: agentWaitingGlowStyle.value,
      agentSnoozeEnabled: agentSnoozeEnabled.value,
      agentSnoozeMinutes: agentSnoozeMinutes.value,
      agentWaitingDockEnabled: agentWaitingDockEnabled.value,
      missionControlEnabled: missionControlEnabled.value,
      agentAutoFocusScene: agentAutoFocusScene.value,
      agentToastIdle: agentToastIdle.value,
      agentToastPermission: agentToastPermission.value,
      agentToastWorking: agentToastWorking.value,
      agentAlertSound: agentAlertSound.value,
      autoSceneClaudeInCursor: autoSceneClaudeInCursor.value,
      appIntegrations: JSON.parse(JSON.stringify(useAppIntegrations().value)),
      autoSceneSwitching: useAutoSceneSwitching().value,
      mcpEnabled: mcpEnabled.value,
      tutorialCompleted: tutorialCompleted.value,
      activeProfileId: activeProfileId.value,
      pressSoundEnabled: pressSoundEnabled.value,
      pressSoundStyle: pressSoundStyle.value,
      // Deep copy for the same structured-clone reason as recentActions above.
      screensaverLayout: JSON.parse(JSON.stringify(screensaverLayout.value)),
      screensaverSpectrumLayout: screensaverSpectrumLayout.value
        ? JSON.parse(JSON.stringify(screensaverSpectrumLayout.value))
        : null,
    }
  }

  function applySettingsObject(settings: Partial<PersistedUserSettings> & LegacyBackgroundFields) {
    if (settings.buttonSize !== undefined) buttonSize.value = settings.buttonSize
    if (settings.buttonTransparency !== undefined) buttonTransparency.value = settings.buttonTransparency
    if (settings.showLabels !== undefined) showLabels.value = settings.showLabels
    if (settings.showTooltips !== undefined) showTooltips.value = settings.showTooltips
    if (settings.animationsEnabled !== undefined) animationsEnabled.value = settings.animationsEnabled
    if (settings.editModeWiggle !== undefined) editModeWiggle.value = settings.editModeWiggle
    if (settings.tiltEffectEnabled !== undefined) tiltEffectEnabled.value = settings.tiltEffectEnabled
    if (settings.dockedSidebarEnabled !== undefined) dockedSidebarEnabled.value = settings.dockedSidebarEnabled
    if (settings.dockedSidebarWidth !== undefined) dockedSidebarWidth.value = settings.dockedSidebarWidth
    if (settings.dockedButtonHeight !== undefined) dockedButtonHeight.value = settings.dockedButtonHeight
    if (
      settings.background !== undefined ||
      settings.backgroundPreference !== undefined ||
      settings.dashboardBackground !== undefined
    ) {
      background.value = migrateBackground(settings)
    }
    if (settings.uiBrightness !== undefined) uiBrightness.value = settings.uiBrightness
    if (settings.toastLevelMigrated === true) toastLevelMigrated.value = true
    if (settings.toastLevel !== undefined) {
      // An unmarked 'all' is the pre-DL-076 inherited default, not a choice —
      // migrate once and mark so a deliberate later "All" pick sticks.
      if (settings.toastLevel === 'all' && settings.toastLevelMigrated !== true) {
        toastLevel.value = 'errors-only'
        toastLevelMigrated.value = true
      } else {
        toastLevel.value = settings.toastLevel
      }
    }
    if (settings.touchMode !== undefined) touchMode.value = settings.touchMode
    if (settings.minimumTouchTargetSize !== undefined) minimumTouchTargetSize.value = settings.minimumTouchTargetSize
    if (settings.defaultGridRows !== undefined) defaultGridRows.value = settings.defaultGridRows
    if (settings.defaultGridCols !== undefined) defaultGridCols.value = settings.defaultGridCols
    if (settings.openSettingsInNewTab !== undefined) openSettingsInNewTab.value = settings.openSettingsInNewTab
    if (settings.autoCloseLauncher !== undefined) autoCloseLauncher.value = settings.autoCloseLauncher
    if (Array.isArray(settings.recentActions)) recentActions.value = settings.recentActions
    if (settings.weatherLocationMode !== undefined) weatherLocationMode.value = settings.weatherLocationMode
    if (settings.weatherManualCity !== undefined) weatherManualCity.value = settings.weatherManualCity
    if (settings.screensaverTimeout !== undefined) screensaverTimeout.value = settings.screensaverTimeout
    if (settings.buttonDefaultAnimation !== undefined) buttonDefaultAnimation.value = settings.buttonDefaultAnimation
    if (settings.buttonDefaultIconLoop !== undefined) buttonDefaultIconLoop.value = settings.buttonDefaultIconLoop
    if (settings.buttonDefaultEffect !== undefined) buttonDefaultEffect.value = settings.buttonDefaultEffect
    // DL-141: 'spectrum'/'systemstats' are screensaver types, not widgets —
    // drop them from any persisted list so old payloads stop rendering them.
    if (Array.isArray(settings.screensaverWidgets)) {
      screensaverWidgets.value = settings.screensaverWidgets
        .filter((id) => id !== 'spectrum' && id !== 'systemstats')
    }
    if (settings.screensaverClockEnabled !== undefined) screensaverClockEnabled.value = settings.screensaverClockEnabled
    if (settings.clock24h !== undefined) clock24h.value = settings.clock24h
    if (settings.confirmCodeActions !== undefined) confirmCodeActions.value = settings.confirmCodeActions
    if (settings.screensaverWeatherSize !== undefined) screensaverWeatherSize.value = settings.screensaverWeatherSize
    if (settings.newsApiKey !== undefined) newsApiKey.value = settings.newsApiKey
    if (settings.newsFeeds !== undefined) newsFeeds.value = settings.newsFeeds
    if (settings.sportsFeeds !== undefined) sportsFeeds.value = settings.sportsFeeds
    if (settings.newsRotateSeconds !== undefined) newsRotateSeconds.value = settings.newsRotateSeconds
    if (settings.marketApiKey !== undefined) marketApiKey.value = settings.marketApiKey
    if (settings.marketTickers !== undefined) marketTickers.value = settings.marketTickers
    if (settings.worldClockTimezones !== undefined) worldClockTimezones.value = settings.worldClockTimezones
    if (settings.screensaverWidgetSize !== undefined) screensaverWidgetSize.value = settings.screensaverWidgetSize
    if (typeof settings.screensaverBackground === 'string') screensaverBackground.value = settings.screensaverBackground
    if (
      settings.screensaverStyle === 'widgets' ||
      settings.screensaverStyle === 'spectrum' ||
      settings.screensaverStyle === 'stats' ||
      settings.screensaverStyle === 'robot' ||
      settings.screensaverStyle === 'shuffle'
    ) {
      screensaverStyle.value = settings.screensaverStyle
    }
    if (settings.screensaverShuffleMinutes !== undefined) screensaverShuffleMinutes.value = settings.screensaverShuffleMinutes
    if (ROBOT_MOODS.includes(settings.robotMood as RobotMood)) robotMood.value = settings.robotMood as RobotMood
    if (settings.robotFaceSide === 'left' || settings.robotFaceSide === 'right') robotFaceSide.value = settings.robotFaceSide
    if (typeof settings.robotQuips === 'boolean') robotQuips.value = settings.robotQuips
    if (settings.robotReactTo !== undefined && settings.robotReactTo !== null && typeof settings.robotReactTo === 'object') {
      robotReactTo.value = sanitizeRobotReactTo(settings.robotReactTo)
    }
    if (settings.spectrumSkin !== undefined) spectrumSkin.value = settings.spectrumSkin
    if (settings.spectrumShuffle !== undefined) spectrumShuffle.value = settings.spectrumShuffle
    if (settings.spectrumShuffleMinutes !== undefined) spectrumShuffleMinutes.value = settings.spectrumShuffleMinutes
    if (settings.spectrumMediaBar !== undefined) spectrumMediaBar.value = settings.spectrumMediaBar
    if (settings.screensaverSpectrumWidgets !== undefined) screensaverSpectrumWidgets.value = settings.screensaverSpectrumWidgets
    if (settings.dashboardFont !== undefined) dashboardFont.value = settings.dashboardFont
    if (settings.appScanningEnabled !== undefined) appScanningEnabled.value = settings.appScanningEnabled
    if (settings.agentAlertsEnabled !== undefined) agentAlertsEnabled.value = settings.agentAlertsEnabled
    if (settings.agentWaitingGlowEnabled !== undefined) agentWaitingGlowEnabled.value = settings.agentWaitingGlowEnabled
    if (settings.dayMode === 'off' || settings.dayMode === 'on' || settings.dayMode === 'auto') dayMode.value = settings.dayMode
    if (typeof settings.sceneBarAutoHideSeconds === 'number') sceneBarAutoHideSeconds.value = settings.sceneBarAutoHideSeconds
    if (settings.agentWaitingGlowStyle !== undefined) agentWaitingGlowStyle.value = settings.agentWaitingGlowStyle
    if (settings.agentSnoozeEnabled !== undefined) agentSnoozeEnabled.value = settings.agentSnoozeEnabled
    if (settings.agentSnoozeMinutes !== undefined) agentSnoozeMinutes.value = settings.agentSnoozeMinutes
    if (settings.agentWaitingDockEnabled !== undefined) agentWaitingDockEnabled.value = settings.agentWaitingDockEnabled
    if (settings.missionControlEnabled !== undefined) missionControlEnabled.value = settings.missionControlEnabled
    if (settings.agentAutoFocusScene !== undefined) agentAutoFocusScene.value = settings.agentAutoFocusScene
    if (settings.agentToastIdle !== undefined) agentToastIdle.value = settings.agentToastIdle
    if (settings.agentToastPermission !== undefined) agentToastPermission.value = settings.agentToastPermission
    if (settings.agentToastWorking !== undefined) agentToastWorking.value = settings.agentToastWorking
    if (settings.agentAlertSound !== undefined) agentAlertSound.value = settings.agentAlertSound
    if (settings.autoSceneClaudeInCursor !== undefined) autoSceneClaudeInCursor.value = settings.autoSceneClaudeInCursor
    // Only adopt a server list that has content, so a fresh window never wipes
    // links this client still holds locally (they migrate up on the next save).
    if (Array.isArray(settings.appIntegrations) && settings.appIntegrations.length > 0) {
      setAppIntegrations(settings.appIntegrations)
    }
    if (typeof settings.autoSceneSwitching === 'boolean') setAutoSceneSwitching(settings.autoSceneSwitching)
    if (settings.mcpEnabled !== undefined) mcpEnabled.value = settings.mcpEnabled
    if (settings.tutorialCompleted !== undefined) tutorialCompleted.value = settings.tutorialCompleted
    if (settings.activeProfileId !== undefined) activeProfileId.value = settings.activeProfileId
    if (settings.pressSoundEnabled !== undefined) pressSoundEnabled.value = settings.pressSoundEnabled
    if (settings.pressSoundStyle !== undefined) pressSoundStyle.value = settings.pressSoundStyle
    if (settings.screensaverLayout !== undefined) {
      screensaverLayout.value = normalizeScreensaverLayout(settings.screensaverLayout)
    }
    if (settings.screensaverSpectrumLayout !== undefined) {
      const raw = settings.screensaverSpectrumLayout
      screensaverSpectrumLayout.value =
        raw && typeof raw === 'object' ? normalizeScreensaverLayout(raw) : null
    }
  }

  /**
   * DL-138: keys whose JSON value differs from `persistedBaseline`. Keys
   * absent from the baseline (new device, newly-added setting) always
   * report changed — they need registering; the sync gate keeps pre-GET
   * sends from leaking them.
   */
  function diffPersistedPayload(payload: PersistedUserSettings): Partial<PersistedUserSettings> {
    const changed: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(payload)) {
      const json = JSON.stringify(value)
      if (key in persistedBaseline) {
        if (json !== JSON.stringify(persistedBaseline[key])) changed[key] = value
      } else if (json !== JSON.stringify(factoryDefaults[key])) {
        // Baseline never saw the key — it counts as a change only if it
        // isn't still sitting at its factory default.
        changed[key] = value
      }
    }
    return changed
  }

  /**
   * Writes two keys: the full flat blob stays the boot cache
   * (byte-compatible — older builds and tests read it as-is), and the
   * DELTA key carries just the changed subset for the storage-event
   * listener in sibling tabs — a stale tab must never get to apply our
   * untouched keys. Returns `changed`.
   */
  function saveSettingsLocalOnly(): Partial<PersistedUserSettings> {
    const payload = buildSettingsPayload()
    const changed = diffPersistedPayload(payload)
    persistedBaseline = { ...persistedBaseline, ...changed }
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(payload))
    localStorage.setItem(SETTINGS_DELTA_KEY, JSON.stringify({ at: Date.now(), changed }))
    return changed
  }

  function loadSettings() {
    const stored = localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (!stored) return

    try {
      const settings = JSON.parse(stored) as Partial<PersistedUserSettings> &
        LegacyBackgroundFields & { showRegularToasts?: boolean }
      // DL-138: the stored blob is what this client last persisted — seed
      // the baseline from it so only edits made after this point propagate.
      persistedBaseline = { ...settings }
      applySettingsObject({
        ...settings,
        buttonSize: settings.buttonSize ?? 1.0,
        buttonTransparency: settings.buttonTransparency ?? 0,
        showLabels: settings.showLabels !== false,
        showTooltips: settings.showTooltips !== false,
        animationsEnabled: settings.animationsEnabled !== false,
        editModeWiggle: settings.editModeWiggle === true,
        tiltEffectEnabled: settings.tiltEffectEnabled === true,
        dockedSidebarEnabled: settings.dockedSidebarEnabled !== false,
        dockedSidebarWidth: settings.dockedSidebarWidth ?? 190,
        dockedButtonHeight: settings.dockedButtonHeight ?? 84,
        uiBrightness: settings.uiBrightness ?? 100,
        // Missing key = blob predates the radio — apply the current factory
        // default. An unmarked 'all' (key or legacy showRegularToasts) is
        // caught by the applySettingsObject migration either way.
        toastLevel: settings.toastLevel ?? SETTINGS_DEFAULTS.toastLevel,
        toastLevelMigrated: settings.toastLevelMigrated === true,
        touchMode: settings.touchMode ?? 'normal',
        minimumTouchTargetSize: settings.minimumTouchTargetSize ?? 44,
        defaultGridRows: settings.defaultGridRows ?? 3,
        defaultGridCols: settings.defaultGridCols ?? 3,
        openSettingsInNewTab: settings.openSettingsInNewTab !== false,
        autoCloseLauncher: settings.autoCloseLauncher !== false,
        recentActions: settings.recentActions ?? [],
        weatherLocationMode: settings.weatherLocationMode ?? 'auto',
        weatherManualCity: settings.weatherManualCity ?? '',
        screensaverTimeout: settings.screensaverTimeout ?? 120,
        buttonDefaultAnimation: settings.buttonDefaultAnimation ?? 'none',
        buttonDefaultIconLoop: settings.buttonDefaultIconLoop ?? 'swing',
        buttonDefaultEffect: settings.buttonDefaultEffect ?? 'none',
        screensaverWidgets: settings.screensaverWidgets ?? [...SETTINGS_DEFAULTS.screensaverWidgets],
        // Missing key = written before the flag existed → keep the clock on.
        screensaverClockEnabled: settings.screensaverClockEnabled ?? true,
        clock24h: settings.clock24h ?? false,
        confirmCodeActions: settings.confirmCodeActions ?? true,
        screensaverWeatherSize: settings.screensaverWeatherSize ?? 100,
        newsApiKey: settings.newsApiKey ?? '',
        newsFeeds: settings.newsFeeds ?? '',
        sportsFeeds: settings.sportsFeeds ?? '',
        newsRotateSeconds: settings.newsRotateSeconds ?? 8,
        marketApiKey: settings.marketApiKey ?? '',
        marketTickers: settings.marketTickers ?? '',
        worldClockTimezones: settings.worldClockTimezones ?? '',
        screensaverWidgetSize: settings.screensaverWidgetSize ?? 100,
        screensaverBackground: settings.screensaverBackground ?? DEFAULT_SCREENSAVER_BACKGROUND_ID,
        screensaverStyle: settings.screensaverStyle ?? 'widgets',
        screensaverShuffleMinutes: settings.screensaverShuffleMinutes ?? 5,
        robotMood: settings.robotMood ?? 'funny',
        robotFaceSide: settings.robotFaceSide ?? 'left',
        robotQuips: settings.robotQuips ?? true,
        robotReactTo: sanitizeRobotReactTo(settings.robotReactTo),
        spectrumSkin: settings.spectrumSkin ?? 'winamp',
        spectrumShuffle: settings.spectrumShuffle === true,
        spectrumShuffleMinutes: settings.spectrumShuffleMinutes ?? 10,
        spectrumMediaBar: settings.spectrumMediaBar ?? true,
        screensaverSpectrumWidgets: settings.screensaverSpectrumWidgets === true,
        dashboardFont: settings.dashboardFont ?? 'default',
        appScanningEnabled: settings.appScanningEnabled === true,
        agentAlertsEnabled: settings.agentAlertsEnabled ?? true,
        agentWaitingGlowEnabled: settings.agentWaitingGlowEnabled ?? true,
        dayMode: settings.dayMode ?? 'off',
        sceneBarAutoHideSeconds: settings.sceneBarAutoHideSeconds ?? 0,
        agentWaitingGlowStyle: settings.agentWaitingGlowStyle ?? 'flash',
        agentSnoozeEnabled: settings.agentSnoozeEnabled ?? true,
        agentSnoozeMinutes: settings.agentSnoozeMinutes ?? 3,
        agentWaitingDockEnabled: settings.agentWaitingDockEnabled ?? true,
        missionControlEnabled: settings.missionControlEnabled ?? true,
        agentAutoFocusScene: settings.agentAutoFocusScene ?? true,
        agentToastIdle: settings.agentToastIdle ?? false,
        agentToastPermission: settings.agentToastPermission ?? false,
        agentToastWorking: settings.agentToastWorking ?? false,
        agentAlertSound: settings.agentAlertSound ?? false,
        autoSceneClaudeInCursor: settings.autoSceneClaudeInCursor ?? true,
        mcpEnabled: settings.mcpEnabled ?? true,
        tutorialCompleted: settings.tutorialCompleted ?? false,
        activeProfileId: settings.activeProfileId ?? null,
        pressSoundEnabled: settings.pressSoundEnabled ?? true,
        pressSoundStyle: settings.pressSoundStyle ?? 'click',
        screensaverLayout: settings.screensaverLayout ?? defaultScreensaverLayout(),
        screensaverSpectrumLayout: settings.screensaverSpectrumLayout ?? null,
      })
    } catch (error) {
      console.error('Failed to load settings:', error)
    }
  }

  function scheduleServerSync() {
    if (serverSyncTimer) {
      clearTimeout(serverSyncTimer)
    }

    serverSyncTimer = setTimeout(() => {
      void persistSettingsToServer()
    }, SERVER_SYNC_DELAY_MS)
  }

  function persistSettingsToServer(): Promise<void> {
    // DL-138: pre-sync sends are suppressed entirely — the queue stays
    // pending until the first loadSettingsFromServer resolves, so a boot
    // path (e.g. compact-device defaults) can't push factory values over
    // the shared file before it has even been read.
    if (!serverSyncEnabled) return Promise.resolve()

    // A PUT already on the wire carries an older payload: mark the current
    // state dirty so the loop below sends it as a trailing write, and return
    // the same promise so callers can await a fully-drained server.
    if (serverSyncInFlight) {
      serverSyncQueued = true
      return serverSyncInFlight
    }

    serverSyncInFlight = (async () => {
      try {
        do {
          serverSyncQueued = false
          // DL-138: send only the keys that changed since baseline — the
          // server merges them into its file (per-field last-write-wins), so
          // untouched stale values can never ride along.
          const keys = [...pendingSyncKeys]
          if (!keys.length) break
          const payload = buildSettingsPayload() as Record<string, unknown>
          const changed: Record<string, unknown> = {}
          for (const key of keys) {
            if (key in payload) changed[key] = payload[key]
          }
          if (!Object.keys(changed).length) {
            pendingSyncKeys.clear()
            break
          }
          await apiClient.put('/user-settings', { settings: changed })
          // On failure the keys stay queued — the next save or sync retries
          // them instead of dropping the edit silently.
          for (const key of keys) pendingSyncKeys.delete(key)
        } while (serverSyncQueued)
      } catch (error) {
        console.warn('Failed to persist settings to server:', error)
      } finally {
        serverSyncInFlight = null
      }
    })()

    return serverSyncInFlight
  }

  function saveSettings() {
    const changed = saveSettingsLocalOnly()
    const changedKeys = Object.keys(changed)
    if (!changedKeys.length) return

    for (const key of changedKeys) pendingSyncKeys.add(key)

    // DL-138: before the first server load we can't know which local values
    // are ours to propagate — the compact-device defaults save at boot would
    // otherwise push factory settings over the shared file. Queue the keys;
    // loadSettingsFromServer flushes them once server state is known.
    if (!serverSyncEnabled) return

    scheduleServerSync()

    if (!isApplyingRemoteSettings) {
      broadcastSettingsToOtherWindows(changed)
    }
  }

  async function flushSettingsToServer() {
    if (serverSyncTimer) {
      clearTimeout(serverSyncTimer)
      serverSyncTimer = null
    }

    saveSettingsLocalOnly()
    await persistSettingsToServer()
  }

  async function loadSettingsFromServer() {
    try {
      // A debounced or in-flight PUT still holds newer local values than the
      // server — drain it before the GET or the stale response below regresses
      // just-changed settings (e.g. the background reverting right after a
      // pick). nextTick() first: the watcher that schedules the PUT flushes on
      // a microtask, so a same-tick change would otherwise slip past the
      // serverSyncTimer check.
      await nextTick()
      // The drain protects in-session edits from being regressed by a stale
      // read — but only once sync is established. On the FIRST load a flush
      // would push the not-yet-synced local blob (compact-device defaults,
      // stale localStorage) over the server file — that is the boot stomp
      // that flipped phones back to the widget dashboard. (DL-138)
      if (serverSyncEnabled) {
        if (serverSyncTimer) {
          await flushSettingsToServer()
        } else if (serverSyncInFlight) {
          await serverSyncInFlight
        }
      }

      const response = await apiClient.get('/user-settings')
      const serverSettings = response.data?.settings as Partial<PersistedUserSettings> | undefined

      if (serverSettings && Object.keys(serverSettings).length > 0) {
        // Route through the guarded remote path — applying directly let the
        // settings watcher rebroadcast server state to every other open
        // window, so each refresh pushed stale values outward and the
        // background picker visibly flickered.
        await applySettingsFromRemote(serverSettings)
        // Post-sync the whole resolved state is agreed — adopt the full
        // payload as baseline so the next diff reports only keys that were
        // genuinely touched afterwards.
        persistedBaseline = { ...persistedBaseline, ...buildSettingsPayload() }
      } else if (localStorage.getItem(SETTINGS_STORAGE_KEY)) {
        // Empty server file — this device seeds it with its full state.
        const payload = buildSettingsPayload()
        await apiClient.put('/user-settings', { settings: payload })
        persistedBaseline = { ...persistedBaseline, ...payload }
      }

      // App->scene links made before field-level sync existed live only in
      // this device's localStorage and never diff as "changed", so the server
      // (and every phone) never got them. Seed them up once if it has none.
      const serverLinks = (serverSettings as { appIntegrations?: unknown } | undefined)?.appIntegrations
      if (
        useAppIntegrations().value.length > 0 &&
        !(Array.isArray(serverLinks) && serverLinks.length > 0)
      ) {
        pendingSyncKeys.add('appIntegrations')
      }

      serverSyncEnabled = true
      // Keys queued by pre-sync saves flush now — with post-sync values, so
      // remote-applied keys echo back harmlessly and genuinely local edits
      // (e.g. compact-device defaults on a key the server lacks) still
      // reach the server.
      if (pendingSyncKeys.size) {
        void persistSettingsToServer()
      }

      applyTouchModeStyles()
      applyUIBrightnessFilter()
      applyButtonTransparency()
    } catch (error) {
      console.warn('Failed to load settings from server, using local cache:', error)
    }
  }

  /**
   * Same GET as `loadSettingsFromServer`, but shared: App.vue calls this on
   * boot to actually populate `tutorialCompleted` and friends, while
   * DashboardView awaits the same in-flight promise before deciding whether
   * to auto-start the first-run tour. Without this, DashboardView's own
   * mounted hook (which fires before App.vue's, per Vue's child-before-parent
   * order) could check `tutorialCompleted` while it still held its `ref(false)`
   * default — re-showing the tour on every launch regardless of what was
   * actually persisted server-side.
   */
  function ensureSettingsLoaded(): Promise<void> {
    if (!settingsLoadPromise) {
      settingsLoadPromise = loadSettingsFromServer()
    }
    return settingsLoadPromise
  }

  watch(
    [
      buttonSize,
      buttonTransparency,
      showLabels,
      showTooltips,
      animationsEnabled,
      editModeWiggle,
      tiltEffectEnabled,
      dockedSidebarEnabled,
      dockedSidebarWidth,
      dockedButtonHeight,
      background,
      uiBrightness,
      toastLevel,
      // Persisting the migration marker is what makes it one-shot — and the
      // save it triggers rebroadcasts the healed payload to peer devices.
      toastLevelMigrated,
      touchMode,
      minimumTouchTargetSize,
      defaultGridRows,
      defaultGridCols,
      openSettingsInNewTab,
      autoCloseLauncher,
      recentActions,
      weatherLocationMode,
      weatherManualCity,
      screensaverTimeout,
      buttonDefaultAnimation,
      buttonDefaultIconLoop,
      buttonDefaultEffect,
      screensaverWidgets,
      screensaverClockEnabled,
      clock24h,
      confirmCodeActions,
      screensaverWeatherSize,
      screensaverStyle,
      screensaverShuffleMinutes,
      robotMood,
      robotFaceSide,
      robotQuips,
      robotReactTo,
      spectrumSkin,
      spectrumShuffle,
      spectrumShuffleMinutes,
      spectrumMediaBar,
      screensaverSpectrumWidgets,
      newsApiKey,
      newsFeeds,
      sportsFeeds,
      newsRotateSeconds,
      marketApiKey,
      marketTickers,
      worldClockTimezones,
      screensaverWidgetSize,
      screensaverBackground,
      dashboardFont,
      screensaverLayout,
      screensaverSpectrumLayout,
      appScanningEnabled,
      agentAlertsEnabled,
      agentWaitingGlowEnabled,
      dayMode,
      sceneBarAutoHideSeconds,
      agentWaitingGlowStyle,
      agentSnoozeEnabled,
      agentSnoozeMinutes,
      agentWaitingDockEnabled,
    missionControlEnabled,
      missionControlEnabled,
      agentAutoFocusScene,
    agentToastIdle,
    agentToastPermission,
    agentToastWorking,
    agentAlertSound,
      agentToastIdle,
      agentToastPermission,
      agentToastWorking,
      agentAlertSound,
      autoSceneClaudeInCursor,
      mcpEnabled,
      tutorialCompleted,
      activeProfileId,
      pressSoundEnabled,
      pressSoundStyle,
    ],
    () => {
      saveSettings()
      applyTouchModeStyles()
      applyUIBrightnessFilter()
      applyButtonTransparency()
    },
    { deep: true }
  )
  
  watch([useAppIntegrations(), useAutoSceneSwitching()], () => saveSettings(), { deep: true })

  function applyTouchModeStyles() {
    const root = document.documentElement
    const multiplier = touchModeMultiplier.value
    
    root.style.setProperty('--touch-multiplier', multiplier.toString())
    const minTouchTarget = usesDeviceTouchScale.value
      ? Math.max(minimumTouchTargetSize.value, 44)
      : minimumTouchTargetSize.value
    root.style.setProperty('--min-touch-target', `${minTouchTarget}px`)
    root.style.setProperty('--spacing-touch-xs', `${0.25 * multiplier}rem`)
    root.style.setProperty('--spacing-touch-sm', `${0.5 * multiplier}rem`)
    root.style.setProperty('--spacing-touch-md', `${1 * multiplier}rem`)
    root.style.setProperty('--spacing-touch-lg', `${1.5 * multiplier}rem`)
    root.style.setProperty('--button-padding-v', `${0.75 * multiplier}rem`)
    root.style.setProperty('--button-padding-h', `${1 * multiplier}rem`)
    root.style.setProperty('--button-min-height', `${Math.max(36 * multiplier, minTouchTarget)}px`)
    root.style.setProperty('--icon-size', `${1 * multiplier}rem`)
    root.style.setProperty('--text-scale', multiplier.toString())
  }

  function applyUIBrightnessFilter() {
    const root = document.documentElement
    const brightnessValue = uiBrightness.value / 100
    root.style.setProperty('--ui-brightness', brightnessValue.toString())
    
    const appElement = document.querySelector('#app')
    if (appElement) {
      (appElement as HTMLElement).style.filter = `brightness(${brightnessValue})`
    }
  }

  // Transparency is stored as a percent (0 = solid) but applied as an
  // opacity factor. Floored at 5% so a stray value can never make every
  // button invisible.
  function applyButtonTransparency() {
    const transparency = Math.min(100, Math.max(0, buttonTransparency.value))
    const opacity = Math.max(0.05, (100 - transparency) / 100)
    document.documentElement.style.setProperty('--deck-btn-opacity', opacity.toString())
  }

  async function loadServerConfig() {
    try {
      const response = await apiClient.get('/config')
      serverConfig.value = response.data.config
    } catch (err) {
      console.error('Failed to load server config:', err)
    }
  }

  async function updateServerConfig(config: Partial<ServerConfig>): Promise<boolean> {
    try {
      const response = await apiClient.put('/config', config)
      if (response.data.success) {
        await loadServerConfig()
        return true
      }
      return false
    } catch (err) {
      console.error('Failed to update server config:', err)
      return false
    }
  }

  function addRecentAction(actionId: string) {
    const index = recentActions.value.indexOf(actionId)
    if (index !== -1) {
      recentActions.value.splice(index, 1)
    }
    
    recentActions.value.unshift(actionId)
    
    if (recentActions.value.length > maxRecentActions) {
      recentActions.value = recentActions.value.slice(0, maxRecentActions)
    }
  }

  function clearRecentActions() {
    recentActions.value = []
  }

  // DL-138: snapshot every ref at factory default BEFORE loadSettings
  // hydrates them — the diff uses it to tell "key the baseline never saw"
  // apart from "key a user actually changed".
  factoryDefaults = { ...(buildSettingsPayload() as Record<string, unknown>) }
  loadSettings()
  detectSmallScreenDefaults()
  applyTouchModeStyles()
  watch(usesDeviceTouchScale, applyTouchModeStyles)
  watch(effectiveTouchMode, applyTouchModeStyles)
  applyUIBrightnessFilter()
  applyButtonTransparency()

  function detectSmallScreenDefaults() {
    if (typeof window === 'undefined') return
    // DL-147: phones/tablets scale per device, never by writing the shared key.
    if (usesDeviceTouchScale.value) return

    const isCompactScreen = window.innerWidth <= 1100 || window.innerHeight <= 650
    const isTouchDevice =
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia('(pointer: coarse)').matches

    if ((isCompactScreen || isTouchDevice) && touchMode.value === 'normal') {
      touchMode.value = 'tablet'
      minimumTouchTargetSize.value = 48
      saveSettings()
      applyTouchModeStyles()
    }
  }

  function initLiveSync() {
    if (liveSyncInitialized || typeof window === 'undefined') {
      return () => {}
    }

    liveSyncInitialized = true

    if ('BroadcastChannel' in window) {
      settingsBroadcastChannel = new BroadcastChannel(SETTINGS_BROADCAST_CHANNEL)
      settingsBroadcastChannel.onmessage = (event) => {
        if (event.data && typeof event.data === 'object') {
          applySettingsFromRemote(event.data as Partial<PersistedUserSettings>)
        }
      }
    }

    const handleStorageEvent = (event: StorageEvent) => {
      // DL-138: the delta key carries the changed subset — the main blob's
      // storage event is ignored so a stale same-browser tab can't push its
      // untouched keys through the full-payload write.
      if (event.key !== SETTINGS_DELTA_KEY || !event.newValue) {
        return
      }

      try {
        const parsed = JSON.parse(event.newValue) as { changed?: Partial<PersistedUserSettings> }
        if (parsed.changed && typeof parsed.changed === 'object') {
          applySettingsFromRemote(parsed.changed)
        }
      } catch {
        // Ignore malformed cross-tab payloads
      }
    }

    const handleSocketSettingsUpdate = (data: { settings?: Partial<PersistedUserSettings> }) => {
      if (data?.settings) {
        applySettingsFromRemote(data.settings)
      }
    }

    // DL-138: a reconnect re-pulls server settings — a stale long-lived
    // client (the panel) self-heals without a page reload. The first
    // 'connect' fires before the initial sync completes, so this is a no-op
    // until serverSyncEnabled flips.
    const handleSocketConnect = () => {
      if (serverSyncEnabled) void loadSettingsFromServer()
    }

    window.addEventListener('storage', handleStorageEvent)
    socketClient.on('user_settings_updated', handleSocketSettingsUpdate)
    socketClient.on('connect', handleSocketConnect)

    return () => {
      window.removeEventListener('storage', handleStorageEvent)
      socketClient.off('user_settings_updated', handleSocketSettingsUpdate)
      socketClient.off('connect', handleSocketConnect)
      settingsBroadcastChannel?.close()
      settingsBroadcastChannel = null
      liveSyncInitialized = false
    }
  }

  return {
    currentTheme,
    serverConfig,
    windowPinned,
    windowPosition,
    windowDocked,
    alwaysOnTop,
    buttonSize,
    buttonTransparency,
    showLabels,
    showTooltips,
    animationsEnabled,
    editModeWiggle,
    tiltEffectEnabled,
    dockedSidebarEnabled,
    dockedSidebarWidth,
    dockedButtonHeight,
    background,
    uiBrightness,
    showHeader,
    toastLevel,
    toastLevelMigrated,
    touchMode,
    minimumTouchTargetSize,
    touchModeMultiplier,
    defaultGridRows,
    defaultGridCols,
    openSettingsInNewTab,
    autoCloseLauncher,
    recentActions,
    weatherLocationMode,
    weatherManualCity,
    screensaverTimeout,
    buttonDefaultAnimation,
    buttonDefaultIconLoop,
    buttonDefaultEffect,
    screensaverWidgets,
    screensaverClockEnabled,
    clock24h,
    confirmCodeActions,
    screensaverWeatherSize,
    newsApiKey,
    newsFeeds,
    sportsFeeds,
    newsRotateSeconds,
    marketApiKey,
    marketTickers,
    worldClockTimezones,
    screensaverWidgetSize,
    screensaverBackground,
    screensaverStyle,
    screensaverShuffleMinutes,
    robotMood,
    robotFaceSide,
    robotQuips,
    robotReactTo,
    spectrumSkin,
    spectrumShuffle,
    spectrumShuffleMinutes,
    spectrumMediaBar,
    screensaverSpectrumWidgets,
    dashboardFont,
    appScanningEnabled,
    agentAlertsEnabled,
    agentWaitingGlowEnabled,
    dayMode,
    sceneBarAutoHideSeconds,
    agentWaitingGlowStyle,
    agentSnoozeEnabled,
    agentSnoozeMinutes,
    agentWaitingDockEnabled,
    agentAutoFocusScene,
    autoSceneClaudeInCursor,
    mcpEnabled,
    tutorialCompleted,
    activeProfileId,
    pressSoundEnabled,
    pressSoundStyle,
    screensaverLayout,
    screensaverSpectrumLayout,
    setScreensaverLayout,
    applyTouchModeStyles,
    applyUIBrightnessFilter,
    applyButtonTransparency,
    loadServerConfig,
    updateServerConfig,
    addRecentAction,
    clearRecentActions,
    saveSettings,
    saveSettingsLocalOnly,
    loadSettings,
    loadSettingsFromServer,
    ensureSettingsLoaded,
    flushSettingsToServer,
    initLiveSync,
  }
})
