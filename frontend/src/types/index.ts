import type { AgentCategoryId } from '@/utils/agentCategories'
// Type definitions for VDock

export type ActionType = 
  | 'url'
  | 'program'
  | 'command'
  | 'hotkey'
  | 'multi_action'
  | 'macro'
  | 'system_control'
  | 'system_metric'
  // Individual performance metrics
  | 'metric_memory'
  | 'metric_cpu_usage'
  | 'metric_cpu_temperature'
  | 'metric_cpu_frequency'
  | 'metric_cpu_power'
  | 'metric_internet_speed'
  | 'metric_harddisk'
  | 'metric_gpu_temperature'
  | 'metric_gpu_frequency'
  | 'metric_gpu_usage'
  | 'metric_gpu_memory_freq'
  | 'metric_gpu_memory_usage'
  // Individual time options
  | 'time_world_clock'
  | 'time_timer'
  | 'time_countdown'
  | 'time_stopwatch'
  // Weather
  | 'weather'
  // Calendar widget
  | 'calendar'
  // Live now-playing track card (SMTC)
  | 'now_playing'
  | 'cross_platform'
  | 'folder'
  | 'plugin'
  // Navigation
  | 'next_page'
  | 'previous_page'
  | 'home_page'
  | 'goto_page'
  | 'switch_scene'
  | 'next_scene'
  | 'previous_scene'
  // Composite actions
  | 'toggle'
  | 'random'
  // Drag control — volume/brightness as a slider face
  | 'slider'
  // Screenshot
  | 'screenshot'
  // UI Control
  | 'ui_control'
  // Generic HTTP request / webhook
  | 'http_request'
  // OBS Studio
  | 'obs_start_recording'
  | 'obs_stop_recording'
  | 'obs_start_streaming'
  | 'obs_stop_streaming'
  | 'obs_switch_scene'
  | 'obs_toggle_source'
  | 'obs_toggle_filter'

export type ButtonShape = 'rectangle' | 'rounded' | 'circle' | 'hexagon' | 'diamond' | 'octagon'

export type ButtonEffect = 'none' | 'glass' | 'neumorphism' | 'gradient' | 'glow' | '3d'

export type ButtonAnimation =
  | 'none' | 'quiet' | 'ripple' | 'sheen' | 'echo' | 'trace' | 'flare' | 'curtain'
  | 'pulse' | 'shimmer' | 'bounce' | 'rotate' | 'wiggle' | 'float' | 'scale' | 'slide'
  | 'fade' | 'spin' | 'tilt' | 'breathe'

export type IconType = 'custom' | 'material' | 'logo' | 'fontawesome' | 'gif' | 'lottie'

export type IconLoop = 'orbit' | 'halo' | 'tilt' | 'beat' | 'squash' | 'bob' | 'spin' | 'pulse' | 'swing' | 'flip' | 'jump'

export type BehaviourType = 'none' | 'pulse' | 'float' | 'breathe' | 'tilt'

export type EffectType = ButtonEffect | 'orbit' | 'prism' | 'carbon' | 'byaction' | 'fire' | 'plasma' | 'particles' | 'aurora' | 'scanline' | 'rain' | 'glowglass' | 'gem' | 'neonrim' | 'watermark' | 'deckkey' | 'statuskey' | 'fullart' | 'folder' | 'sunset' | 'ocean' | 'candy' | 'terminal' | 'midnight' | 'paper' | 'outline'

export interface ButtonHighlight {
  mode: 'steady' | 'breathe' | 'comet' | 'sweep' | 'aurora'
  color: string
}

export interface ButtonLayers {
  highlight?: ButtonHighlight
  fill?: { type: 'none' | 'solid' | 'gradient' | 'tint' | 'image' | 'video'; value?: string }
  effect?: { type: EffectType; tint: 'brand' | string; intensity?: number }
  icon?: { type: IconType; value: string | string[]; loop?: IconLoop; size?: number }
  label?: { text: string; secondary?: string }
  behaviour?: BehaviourType
}

export interface MacroStep {
  type: 'hotkey' | 'delay' | 'text' | 'click'
  keys?: string[]
  text?: string
  delay?: number
  position?: { x: number; y: number }
}

export type PerformanceMetric = 
  | 'memory'
  | 'cpu_usage'
  | 'cpu_temperature'
  | 'cpu_frequency'
  | 'cpu_package_power'
  | 'internet_speed'
  | 'harddisk'
  | 'gpu_temperature'
  | 'gpu_core_frequency'
  | 'gpu_core_usage'
  | 'gpu_memory_frequency'
  | 'gpu_memory_usage'

export type TimeOptionType = 'world_time' | 'timer' | 'countdown'

export interface ButtonAction {
  type: ActionType
  config: Record<string, any>
  /** When the press fires: 'release' (default, today's click) or 'press' (pointerdown). */
  trigger?: 'press' | 'release'
  /** Push-to-talk: fires on pointerup after `action` ran on pointerdown. */
  release_action?: { type: ActionType; config: Record<string, any> }
  macro_steps?: MacroStep[]
  performance_metrics?: PerformanceMetric[]
  time_option?: TimeOptionType
  timer_duration?: number
  countdown_target?: string
  timezone?: string
  weather_location?: string
}

export interface ButtonPosition {
  row: number
  col: number
}

export interface ButtonSize {
  rows: number
  cols: number
}

export interface ButtonStyle {
  backgroundColor?: string
  innerBackgroundColor?: string
  borderColor?: string
  borderWidth?: number
  textColor?: string
  fontSize?: number
  iconSize?: number
  opacity?: number
  enhanced?: boolean
  effect?: EffectType
  animation?: ButtonAnimation
  gradient?: string
  glowColor?: string
  shadowIntensity?: number
  [key: string]: any
}

/**
 * Conditional-style rule (DL-122): when `when` matches the live
 * conditional state, `then` patches the button's appearance for that
 * render — first matching rule wins. Evaluated client-side by
 * `services/buttonRules.ts`; the backend stores it verbatim.
 */
export interface ButtonRule {
  when: {
    /** e.g. 'volume.muted', 'now_playing.playing', 'agent.claude.state',
        'timer.running', 'time.hour' */
    source: string
    op: 'eq' | 'neq' | 'lt' | 'lte' | 'gt' | 'gte' | 'truthy'
    value?: unknown
  }
  then: {
    tone?: 'warning' | 'critical' | 'success' | 'accent'
    /** FontAwesome [prefix, name] pair, e.g. ['fas', 'volume-mute']. */
    icon?: [string, string]
    sublabel?: string
    dim?: boolean
  }
}

export interface Button {
  id: string
  label: string
  secondary_label?: string
  icon?: string | string[]
  icon_type?: 'fontawesome' | 'material' | 'custom'
  media_url?: string // For video/gif files
  media_type?: 'video' | 'gif' | 'image'
  action?: ButtonAction
  shape: ButtonShape
  position: ButtonPosition
  size: ButtonSize
  style?: ButtonStyle
  layers?: ButtonLayers
  tooltip?: string
  enabled: boolean
  rules?: ButtonRule[]
  /** DL-165: ask "Are you sure?" before running. 'default' follows Settings -> Security. */
  confirm?: 'default' | 'always' | 'never'
  /** DL-166: agent-scene category override; absent or '' = auto-resolve from the action (utils/agentCategories). */
  category?: AgentCategoryId | ''
  /** DL-167: hand-authored portrait placement; absent = auto-placed after the authored ones. */
  portrait?: { position: ButtonPosition; size: ButtonSize }
}

export interface GridConfig {
  rows: number
  cols: number
}

export interface Background {
  type: 'solid' | 'gradient' | 'image' | 'preset'
  color?: string
  preset?: string  // id from the dashboard background list (data/backgrounds.ts)
  gradient?: {
    from: string
    to: string
    direction?: string
  }
  image?: string
}

export interface Page {
  id: string
  name: string
  buttons: Button[]
  grid_config: GridConfig
  /** DL-167: hand-authored portrait grid; present = phones in portrait use it instead of the auto reflow. */
  portrait_grid?: GridConfig
  background?: Background
}

export interface Scene {
  id: string
  name: string
  icon?: string
  color?: string
  pages: Page[]
  background?: Background  // Optional per-scene background override (image URL, gradient, or solid)
  appId?: string // Known app this scene is themed for (app-profile/template id, e.g. 'claude-code') — picks up its bundled default background
  disableAppBackground?: boolean // Opt out of the app's bundled default background
  isActive?: boolean
  buttonSize?: number // Size multiplier for scene buttons
  triggeredByApp?: string // App executable name that triggers this scene
  autoCreated?: boolean // Whether this scene was auto-created by app integration
  isDefault?: boolean // Whether this is the profile's factory-reset-able default scene
  transition_style?: 'light-bar' | 'flip' | 'iris' | 'cascade' | 'glitch' | 'dissolve'
  stagger_order?: 'by-column' | 'by-row' | 'diagonal' | 'random' | 'none'
  overlay_style?: 'none' | 'light-sweep' | 'aurora' | 'plasma' | 'rainbow' | 'fire-wall' | 'scanline' | 'rain'
  overlay_mode?: 'keys' | 'full-bleed'
  created_at?: string
  updated_at?: string
}

export interface Profile {
  id: string
  name: string
  description: string
  icon?: string
  avatar?: string // URL or path to avatar image/gif
  scenes: Scene[]
  dockedButtons?: Button[] // Buttons that persist across all scenes
  /** Factory seed keys already added or already present (DL-079) — makes the
      missing-scene backfill one-shot so a deleted seed stays deleted. */
  factorySeedsApplied?: string[]
  theme: string
  settings?: ProfileSettings
  created_at?: string
  updated_at?: string
}

export interface ProfileSettings {
  defaultGridRows?: number
  defaultGridCols?: number
  buttonSize?: number
  showLabels?: boolean
  showTooltips?: boolean
  animationsEnabled?: boolean
  editModeWiggle?: boolean
}

export interface Theme {
  id: string
  name: string
  colors: Record<string, string>
}

export interface PluginInfo {
  id: string
  name: string
  version: string
  author: string
  description: string
  actions: string[]
}

export interface ActionResult {
  success: boolean
  message: string
  /** Top-level extra explanation the backend sends on failure — shown in
      the toast's Details toggle. (Some actions also nest a `details` key
      inside `data`; readers prefer this field.) */
  details?: string
  data?: Record<string, any>
}

export interface RunningApp {
  bundle_id?: string
  view_id?: 'codex' | 'chatgpt' | null
  name: string
  exe: string
  pid: number
  path?: string
}

export interface AppIntegration {
  appExe: string
  appName: string
  enabled: boolean
  sceneId?: string
  sceneName?: string
  autoCreateScene: boolean
}

export interface SystemMetricData {
  type: 'cpu' | 'memory' | 'disk' | 'network' | 'temperature' | 'battery' | 'processes'
  value?: number
  unit?: string
  status?: 'normal' | 'warning' | 'critical'
  details?: any
  timestamp?: string
}

export interface ServerConfig {
  host: string
  port: number
  require_auth: boolean
  allow_lan: boolean
  use_ssl: boolean
  enable_plugins: boolean
  /** Primary LAN IPv4 — target of the 'Connect a device' QR. */
  lan_ip?: string | null
  /** Optional override for the QR-card host (hostname or IPv4). Null = auto lan_ip. */
  deck_host?: string | null
  /** True when the running server binds broadly enough for LAN devices to reach it. */
  lan_reachable?: boolean
  /** Allow LAN / HTTPS changed since the server bound its socket — restart to apply (DL-007). */
  restart_required?: boolean
  /** A deck password exists — the password itself is never returned (DL-126). */
  auth_password_set?: boolean
  /** Phone access guarded by pairing tokens alone — the password is generated and hidden (DL-154). */
  pair_only?: boolean
  /** Windows network profile of the LAN adapter; 'unknown' off Windows (DL-154). */
  network_profile?: 'public' | 'private' | 'domain' | 'unknown'
  /** Write-only: set/change the deck password via PUT /api/config (DL-126). */
  auth_password?: string
  /** True when running as the packaged app — firewall prompts name VDock, not Python. */
  packaged?: boolean
}

