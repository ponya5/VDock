<template>
  <section
    class="mobile-agent-console"
    :class="[`state-${displayState}`, { 'no-actions': !showsActions, 'still': !settingsStore.animationsEnabled }]"
    :style="consoleStyle"
    :aria-label="`${agentName} console`"
  >
    <div class="mac-side" :class="'state-' + displayState" data-testid="agent-status-banner">
      <svg class="focus-wave" viewBox="0 0 315 150" preserveAspectRatio="none" aria-hidden="true">
        <path v-for="(line, i) in strands" :key="i" :d="line.path" :opacity="line.opacity"
          :stroke-width="i % 5 ? .8 : 1.3" />
      </svg>
      <div class="focus-brand">
        <img v-if="logo" :src="logo" alt="" />
        <FontAwesomeIcon v-else :icon="['fas','terminal']" />
        <div class="focus-name">
          <strong>{{ agentName }}</strong>
          <AgentSessionPicker
            v-if="showSessionPicker"
            class="mac-target"
            :rows="targetRows"
            :pinned-pid="pinnedPid"
            :resolved-pid="resolvedPid"
            :waiting-glow-on="waitingGlowOn"
            :target-label="targetLabel"
            :effective-session="effectiveSession"
            :linked-accent="linkAccent"
            :linked-badge="linked?.badge"
            @pick="chooseTarget"
            @identify="identify"
            @opened="refreshTargets"
          />
          <!-- Only when the picker is absent - otherwise it duplicates the
               session chip's label (both read the project dir name). -->
          <span v-else-if="projectName" class="mac-project" :title="stateEntry?.cwd">
            <FontAwesomeIcon :icon="['fas', 'folder-open']" />
            {{ projectName }}
          </span>
        </div>
        <button v-if="activity.length" type="button" class="activity-trigger" aria-label="Recent activity"
          aria-haspopup="dialog" @click="historyDialog?.showModal()">
          <FontAwesomeIcon :icon="['fas','clock-rotate-left']" />
        </button>
      </div>
      <dialog class="history-panel" ref="historyDialog" aria-label="Recent activity" @click.self="historyDialog?.close()">
        <div class="focus-heading">
          <strong>{{ agentName }} · Activity</strong>
          <button type="button" aria-label="Close" @click="historyDialog?.close()">
            <FontAwesomeIcon :icon="['fas','xmark']" />
          </button>
        </div>
        <p v-if="!activity.length">No updates received for this session yet.</p>
        <div v-for="event in activity" :key="event.id" class="focus-entry">
          <FontAwesomeIcon :icon="['fas', event.icon]" />
          <span>{{ event.text }}</span>
          <time>{{ event.time }}</time>
        </div>
      </dialog>
      <div class="focus-status">
        <span class="asb-word" role="status">{{ stateWord }}</span>
        <span v-if="elapsed" class="focus-time">
          <FontAwesomeIcon :icon="['fas','clock']" /> {{ elapsed }}
        </span>
      </div>
      <h2 class="mac-state-label">{{ statusLine || fallbackTitle }}</h2>
      <div v-if="displayState === 'permission' && profile?.status_source === 'claude'" class="focus-permission">
        Check the selected option on your computer before approving.
      </div>
      <div v-else-if="displayState === 'permission' && !profile?.state_actions?.permission?.length" class="focus-permission">
        Respond on your computer. The controls below are editor shortcuts.
      </div>
      <button v-if="recap" type="button" class="mac-recap"
        :class="{ expanded: recapOpen }" :aria-expanded="recapOpen"
        data-testid="agent-recap" @click="recapOpen = !recapOpen">
        <span class="mac-recap-label">{{ recap.label }}</span>
        <span class="mac-recap-text">{{ recap.text }}</span>
      </button>
      <div v-if="linked || othersSummary" class="focus-meta">
        <span v-if="linked && showsActions" class="mac-actions-for" data-testid="actions-for">
          <FontAwesomeIcon :icon="['fas', 'link']" /> acts on {{ linked.label }}
        </span>
        <span v-if="othersSummary" data-testid="others-summary">{{ othersSummary }}</span>
      </div>
    </div>

    <div class="focus-controls">
      <div v-if="shortcuts.length" class="mac-main">
        <div class="mac-nav" :class="{ grouped: showsGroups }">
          <div class="mac-modes" role="group" aria-label="Button view" data-testid="agent-view-toggle">
            <button type="button" data-mode="favorites" aria-label="Favorites" :aria-pressed="favoritesActive"
              @click="save({ active: true })">
              <FontAwesomeIcon :icon="['fas','star']" /><span>Favorites</span>
            </button>
            <button v-if="showViewToggle" type="button" data-mode="groups" :aria-pressed="showsGroups"
              @click="chooseView('groups')">Groups</button>
            <button type="button" data-mode="all" :aria-pressed="!favoritesActive && !showsGroups"
              @click="chooseView('all')">All</button>
          </div>
          <button v-if="favoritesActive" type="button" class="favorite-edit" aria-label="Edit favorites"
            @click="editor?.open(favoriteIds)">
            <FontAwesomeIcon :icon="['fas','pen']" /> <span>Edit</span>
          </button>
          <AgentCategoryRail
            v-if="showsGroups"
            :groups="railGroups"
            :selected="selectedId"
            :badge="sessionBadge"
            orientation="horizontal"
            @select="agentView.setCategory"
          />
        </div>

        <div
          v-if="visibleShortcuts.length > 0"
          id="agent-cat-panel"
          ref="tilesEl"
          class="mac-shortcuts"
          :style="fitStyle"
          :class="{
            'in-groups': showsGroups,
            compact: (fit?.rowH ?? 99) < 64,
            short: (fit?.rowH ?? 99) < 54,
            narrow: (fit?.tileW ?? 999) < 150,
            'more-below': moreBelow,
          }"
          @scroll.passive="updateMoreBelow"
          :role="showsGroups ? 'tabpanel' : undefined"
          :aria-labelledby="showsGroups && selectedId ? `agent-cat-tab-${selectedId}` : undefined"
          aria-label="Shortcuts"
        >
          <button
            v-for="shortcut in visibleShortcuts"
            :key="shortcut.button.id"
            type="button"
            :class="[isQuiet(shortcut) ? 'mac-link' : 'mac-shortcut', { highlighted: shortcut.isHighlighted },
              shortcutFinish(shortcut) && 'deck-button-' + shortcutFinish(shortcut)]"
            :disabled="busy"
            :title="shortcut.button.tooltip || shortcut.label"
            @pointerdown="previewPress(shortcut)"
            @click="runShortcut(shortcut)"
          >
            <KeyHighlight v-if="shortcut.button.layers?.highlight" :highlight="shortcut.button.layers.highlight"
              :animated="settingsStore.animationsEnabled" />
            <span v-if="pressed?.id === shortcut.button.id && settingsStore.animationsEnabled"
              :key="pressed.seq" class="key-feedback" :data-motion="pressed.motion" aria-hidden="true"
              @animationend="pressed = null" />
            <FontAwesomeIcon
              :icon="runningShortcutId === shortcut.button.id ? ['fas', 'spinner'] : shortcut.icon"
              :spin="runningShortcutId === shortcut.button.id"
              :class="[!isQuiet(shortcut) && 'mac-shortcut-icon',
                settingsStore.animationsEnabled && runningShortcutId !== shortcut.button.id &&
                shortcut.button.layers?.icon?.loop && 'loop-' + shortcut.button.layers.icon.loop]"
            />
            <span :class="isQuiet(shortcut) ? undefined : 'mac-shortcut-label'">{{ shortcut.label }}</span>
          </button>
        </div>

        <AgentFavoritesEditor ref="editor" :name="agentName" :items="shortcuts" :defaults="defaults"
          :most-used="mostUsed" :count="count" @save="ids => save({ ids, active: true })" />
      </div>
      <div v-if="showsActions" class="mac-actions" :key="displayState">
        <dialog ref="toolsDialog" class="history-panel session-tools" aria-label="More session actions"
          @click.self="toolsDialog?.close()">
          <div class="focus-heading">
            <strong>{{ agentName }} · Session actions</strong>
            <button type="button" aria-label="Close" @click="toolsDialog?.close()">
              <FontAwesomeIcon :icon="['fas','xmark']" />
            </button>
          </div>
          <button v-for="action in tools" :key="action.id" type="button" class="mac-action"
            :disabled="busy" :title="action.description" @click="toolsDialog?.close(); runAction(action)">
            <FontAwesomeIcon :icon="['fas', actionGlyph(action)]" :spin="runningActionId === action.id" />
            <span>{{ action.label }}</span>
          </button>
        </dialog>
        <div class="focus-primary">
          <button v-for="action in mainActions" :key="action.id" type="button" class="mac-action"
            :class="{ primary: action === primaryAction, danger: isStop(action) }"
            :disabled="busy" :title="action.description" @click="runAction(action)">
            <FontAwesomeIcon :icon="['fas', actionGlyph(action)]" :spin="runningActionId === action.id" />
            <span>{{ action.id === 'cc_queue' ? 'Queue draft' : action.label }}</span>
          </button>
          <button v-if="tools.length" type="button" class="more-tools" aria-label="More session actions"
            aria-haspopup="dialog" @click="toolsDialog?.showModal()">
            <FontAwesomeIcon :icon="['fas','ellipsis']" />
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, toRef, watch, watchEffect } from 'vue'
import { mobileTileMotion, mobileTileLook, tileFinish } from '@/utils/tileLook'
import KeyHighlight from './KeyHighlight.vue'
import { motionForFinish, pressMotion } from '@/utils/keyMotion'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import type { Button, Scene } from '@/types'
import { useDashboardStore } from '@/stores/dashboard'
import { useNotificationsStore } from '@/stores/notifications'
import { useSettingsStore } from '@/stores/settings'
import type { AgentStateName } from '@/api/appProfiles'
import { type AgentSessionAction, trackAgentSurfaceVisibility, useAgentSession } from '@/composables/useAgentSession'
import { profileSessionMarker, useAgentTargets } from '@/composables/useAgentTargets'
import { isAgentWaitingDismissed } from '@/services/agentWaiting'
import { normalizeFaIcon } from '@/utils/normalizeFaIcon'
import { vibrate } from '@/utils/haptics'
import AgentSessionPicker from '@/components/AgentSessionPicker.vue'
import { agentBrandFor } from '@/services/agentBrand'
import AgentFavoritesEditor from '@/components/AgentFavoritesEditor.vue'
import { useAgentFavorites } from '@/composables/useAgentFavorites'
import AgentCategoryRail from '@/components/AgentCategoryRail.vue'
import { selectedCategoryId, useAgentSceneView } from '@/composables/useAgentSceneView'
import { formatElapsed, useAgentClock, useAgentStateSince } from '@/composables/useAgentStateSince'
import { AGENT_CATEGORIES, PAGE_NAVIGATION_ACTIONS, resolveButtonCategory, type AgentCategoryId, type CategoryGroup } from '@/utils/agentCategories'
import { summarizeOtherSessions, toAgentState } from '@/utils/agentSessionSummary'
import { fitTiles, MAX_TILE_W, type TileFit } from '@/utils/consoleTileFit'

interface ConsoleShortcut {
  button: Button
  label: string
  icon: [string, string]
  isHighlighted: boolean
  isLink: boolean
}

const strands = Array.from({ length: 30 }, (_, i) => {
  const k = i / 29
  return {
    path: `M0 ${118-k*44} C60 ${10+122*k},135 ${184-100*k},204 ${86-k*38} S294 ${26+110*k},345 ${37+58*k}`,
    opacity: .1 + .54 * k,
  }
})

const props = defineProps<{ scene: Scene | null }>()

/** Scene buttons that start the agent — highlighted while it isn't running. */
const LAUNCH_ACTIONS = new Set(['claude_continue', 'program'])
/** Buttons that open something OUTSIDE the session — web pages (url) and
    app/web launchers (claude_open → claude.ai / desktop app). They keep a dashed outline. */
const WEB_LINK_ACTIONS = new Set(['url', 'claude_open'])

const dashboardStore = useDashboardStore()
const notificationsStore = useNotificationsStore()
const settingsStore = useSettingsStore()
// DL-165: the linked session's own state drives the actions (set below once the session list is known).
const stateOverride = ref<AgentStateName | null>(null)
const {
  profile,
  stateEntry,
  currentState,
  flashActionId,
  isAgentDetected,
  isAgentPossiblyRunning,
  visibleActions,
  runningActionId,
  runAction,
} = useAgentSession(toRef(props, 'scene'), stateOverride)

const runningShortcutId = ref<string | null>(null)

// DL-071: which live CLI session the actions/shortcuts drive. The chip strip
// shows whenever at least one session is detected (or a pin is set) so the
// current target is always visible — it only vanishes with zero sessions.
const sessionMarker = computed(() => profileSessionMarker(profile.value))
const {
  sessionRows: targetRows,
  pinnedPid,
  resolvedPid,
  effectiveSession,
  targetLabel,
  refresh: refreshTargets,
  setTarget,
  identify,
} = useAgentTargets(sessionMarker)

// DL-165: which session the actions are linked to (shown in its colour) and what the others are doing.
const linked = computed(() => targetRows.value.find(r => r.pid === effectiveSession.value?.pid) ?? null)
watchEffect(() => {
  // An unreported pinned terminal must not inherit a different session's permission state.
  const row = linked.value
  stateOverride.value = row
    ? toAgentState(row.state) ?? (targetRows.value.length > 1 ? 'unknown' : null)
    : null
})
const linkAccent = computed(() => linked.value?.accent ?? null)
const othersSummary = computed(() => summarizeOtherSessions(targetRows.value, linked.value?.pid))

const showSessionPicker = computed(() =>
  Boolean(sessionMarker.value) &&
  (targetRows.value.length > 0 || pinnedPid.value !== null)
)

// DL-080: idle sessions get the same waiting cue the desktop bar gives —
// the phone's chip strip is where the "which session wants me" lands. A
// snoozed episode quiets the ring until the next ready event.
const waitingGlowOn = computed(() =>
  settingsStore.agentWaitingGlowEnabled !== false &&
  !isAgentWaitingDismissed(profile.value?.status_source)
)

async function chooseTarget(pid: number | null): Promise<void> {
  vibrate(10)
  // Arming a session flashes its real window — on a phone there's no room
  // to *describe* which terminal a chip is, so the terminal itself waves.
  if (pid !== null && pid !== pinnedPid.value) void identify(pid)
  // Tapping the pinned session releases it — same as tapping Auto.
  await setTarget(pid === pinnedPid.value ? null : pid)
}

const agentName = computed(() => props.scene?.name || profile.value?.label || 'Agent')
// A source snapshot can represent another terminal. Prefer the selected
// row and suppress aggregate text whenever its ownership is ambiguous.
const entry = computed(() => {
  const value = stateEntry.value
  const row = linked.value
  if (row && (targetRows.value.length > 1 || (value?.session_count ?? 0) > 1 ||
    (row.cwd && value?.cwd && row.cwd !== value.cwd) || toAgentState(row.state) !== value?.state)) return
  return value
})
const logo = computed(() => profile.value?.status_source === 'claude'
  ? '/logos/claude-color.png' : agentBrandFor(profile.value?.status_source).logo)
const projectName = computed(() => entry.value?.project ?? '')
const hasLiveSession = computed(() => targetRows.value.length > 0)
const displayState = computed(() => (isAgentPossiblyRunning.value || hasLiveSession.value ? currentState.value : 'offline'))
const showsActions = computed(() => displayState.value !== 'offline' && visibleActions.value.length > 0)
const consoleStyle = computed(() => ({ '--link-accent': linkAccent.value || undefined }))
const statusLine = computed(() => {
  if (linked.value?.detail) return linked.value.detail
  if (entry.value?.message) return entry.value.message
  if (hasLiveSession.value && !entry.value && !linked.value?.state) return 'Session running'
  if (!hasLiveSession.value && profile.value && !entry.value && !isAgentDetected.value) return 'No open session'
  return ''
})
const stateWord = computed(() => ({
  working: 'Working', ready: 'Ready', permission: 'Needs approval',
  offline: 'Offline', unknown: isAgentDetected.value || hasLiveSession.value ? 'Running' : 'Status unavailable',
})[displayState.value])
const fallbackTitle = computed(() => ({
  working: 'Task in progress', ready: 'Ready for a prompt', permission: 'Review the request on your computer',
  offline: 'Open a session to start', unknown: 'Waiting for live status',
})[displayState.value])

const recap = computed(() => {
  const state = displayState.value
  if (!entry.value || state === 'permission' || state === 'offline') return null
  const prompt = entry.value.prompt?.trim()
  const reply = entry.value.reply?.trim()
  if (state === 'working' && prompt) return { label: 'Working on', text: prompt.slice(0, 2000) }
  if (reply) return { label: 'Last reply', text: reply.slice(0, 2000) }
  return null
})
const recapOpen = ref(false)
const toolsDialog = ref<HTMLDialogElement>()
const historyDialog = ref<HTMLDialogElement>()
const sessionKey = computed(() => JSON.stringify([
  profile.value?.status_source, linked.value?.pid, linked.value?.started, linked.value?.cwd ?? entry.value?.cwd,
]))
watch([displayState, sessionKey], () => {
  recapOpen.value = false
  if (toolsDialog.value?.open) toolsDialog.value.close()
  if (historyDialog.value?.open) historyDialog.value.close()
})
const sinceMs = useAgentStateSince(sessionKey, displayState)
const timed = computed(() => displayState.value === 'working' || displayState.value === 'permission')
const now = useAgentClock(timed)
const elapsed = computed(() => timed.value && sinceMs.value ? formatElapsed(Math.max(0, now.value - sinceMs.value)) : '')

// Keep only observations for the displayed session. Polling the same
// snapshot again must not fill the feed with duplicates.
interface ActivityRow { id: number; text: string; time: string; icon: string }
const activity = ref<ActivityRow[]>([])
let seq = 0
let lastPrompt: string | undefined
watch(sessionKey, () => {
  activity.value = []
  lastPrompt = undefined
})
watch([displayState, statusLine, recap, sessionKey], () => {
  if (!entry.value && !linked.value) return
  const text = statusLine.value || recap.value?.text || stateWord.value
  // A hook can include the initiating prompt without its own timestamp.
  // Keep it separate from the timestamped state and never infer a time.
  const prompt = entry.value?.prompt?.trim()
  if (prompt && prompt !== text && prompt !== lastPrompt) {
    activity.value.unshift({ id: ++seq, text: 'Prompt · ' + prompt.slice(0, 2000), time: '', icon: 'terminal' })
  }
  lastPrompt = prompt
  const icon = ({ permission: 'shield-halved', working: 'play', ready: 'circle-check', offline: 'power-off', unknown: 'terminal' })[displayState.value]
  if (activity.value[0]?.text === text && activity.value[0]?.icon === icon) return
  const time = new Date(entry.value?.ts ? entry.value.ts * 1000 : Date.now())
    .toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
  activity.value = [{ id: ++seq, text, time, icon }, ...activity.value.slice(0, 19)]
}, { immediate: true })

const busy = computed(() => runningActionId.value !== null || runningShortcutId.value !== null)
function isStop(action: AgentSessionAction) {
  return /_(interrupt|stop|cancel|deny|reject)$/.test(action.id)
}
function actionGlyph(action: AgentSessionAction) {
  if (runningActionId.value === action.id) return 'spinner'
  return flashActionId?.value === action.id ? 'check' : action.icon
}
// Keep existing commands and their exact payloads. Queue submits the host's
// existing draft. Never turn an editor's Accept Diff into an approval.
const primaryAction = computed(() => {
  if (displayState.value === 'permission' && !profile.value?.state_actions?.permission?.length) return
  return visibleActions.value.find(a => a.id === 'cc_queue')
    ?? visibleActions.value.find(a => a.isPrimary && !isStop(a))
})
const mainActions = computed(() => {
  const actions = visibleActions.value
  const primary = primaryAction.value
  const secondary = actions.find(a => a !== primary && isStop(a)) ?? actions.find(a => a !== primary)
  return [secondary, primary].filter((a): a is AgentSessionAction => !!a)
})
const tools = computed(() => visibleActions.value.filter(a => !mainActions.value.includes(a)))

function shortcutLabel(button: Button): string {
  return button.layers?.label?.text || button.label || button.tooltip || ''
}

const shortcuts = computed<ConsoleShortcut[]>(() => {
  const pages = props.scene?.pages ?? []
  return pages
    .flatMap(page => page.buttons)
    .filter(button =>
      button.enabled !== false &&
      Boolean(button.action) &&
      !PAGE_NAVIGATION_ACTIONS.has(button.action?.type ?? '') &&
      Boolean(shortcutLabel(button))
    )
    .map(button => ({
      button,
      label: shortcutLabel(button),
      icon: normalizeFaIcon(button.layers?.icon?.value ?? button.icon),
      isHighlighted:
        !isAgentPossiblyRunning.value && LAUNCH_ACTIONS.has(button.action?.type ?? ''),
      isLink: WEB_LINK_ACTIONS.has(button.action?.type ?? ''),
    }))
})

/** Session-driving scene buttons — the tile grid. */
const shortcutTiles = computed(() => shortcuts.value.filter(s => !s.isLink))
/** Web links (claude.ai & friends) — shown last in All. */
const linkShortcuts = computed(() => shortcuts.value.filter(s => s.isLink))

// DL-166: the shortcuts split into categories (Groups) or show whole (All).
const agentView = useAgentSceneView(computed(() => props.scene?.id))
// Older Grok Build templates saved hotkeys without command IDs. Group
// known labels for display only, keeping the user's actual shortcuts intact.
const legacyEditorGroups = new Map<string, AgentCategoryId>([
  ['New Agent Prompt', 'session'], ['Submit', 'session'],
  ['Send Follow-up', 'prompts'], ['Cursor Composer', 'prompts'],
  ['Composer (Full Screen)', 'prompts'], ['Cursor Chat', 'prompts'],
  ['Accept Diff', 'review'],
])
const shortcutGroups = computed(() => {
  const buckets = new Map<string, ConsoleShortcut[]>()
  for (const shortcut of shortcuts.value) {
    const { button, label } = shortcut
    const legacy = profile.value?.status_source === 'cursor' && button.action?.type === 'hotkey' && !button.category
    const id = (legacy && legacyEditorGroups.get(label)) || resolveButtonCategory(button)
    buckets.set(id, [...(buckets.get(id) ?? []), shortcut])
  }
  return AGENT_CATEGORIES.filter(def => buckets.has(def.id)).map(def => ({ ...def, items: buckets.get(def.id)! }))
})
const railGroups = computed<CategoryGroup[]>(() =>
  shortcutGroups.value.map(g => ({ id: g.id, label: g.label, icon: g.icon, buttons: g.items.map(i => i.button) })))
const showViewToggle = computed(() => shortcutGroups.value.length >= 2)
const editor = ref<InstanceType<typeof AgentFavoritesEditor>>()
const { active: favoritesActive, favorites, ids: favoriteIds, defaults, mostUsed, count, save, record } =
  useAgentFavorites(computed(() => props.scene?.id), shortcuts)
function chooseView(mode: 'groups' | 'all') {
  agentView.setMode(mode)
  save({ active: false })
}
watch([displayState, sessionKey], () => editor.value?.close())
const showsGroups = computed(() => !favoritesActive.value && showViewToggle.value && agentView.mode.value === 'groups')
const selectedId = computed(() => selectedCategoryId(agentView.category.value, shortcutGroups.value))
const visibleShortcuts = computed(() => {
  if (favoritesActive.value) return favorites.value
  if (showsGroups.value) return shortcutGroups.value.find(g => g.id === selectedId.value)?.items ?? []
  return [...shortcutTiles.value, ...linkShortcuts.value]
})
function isQuiet(shortcut: ConsoleShortcut): boolean {
  return shortcut.isLink || (showsGroups.value && selectedId.value === 'links')
}
const look = inject(mobileTileLook, null)
const localMotion = inject(mobileTileMotion, null)
const pressed = ref<{ id: string; seq: number; motion: string } | null>(null)
function shortcutFinish(shortcut: ConsoleShortcut) {
  if (!look || isQuiet(shortcut)) return
  return tileFinish(look.value, shortcut.button.action)
}
function previewPress(shortcut: ConsoleShortcut) {
  const finish = shortcutFinish(shortcut)
  const motion = localMotion?.value ?? pressMotion(shortcut.button)
  if (!isQuiet(shortcut) && (finish || motion !== 'none') && settingsStore.animationsEnabled && motion !== 'quiet') {
    pressed.value = { id: shortcut.button.id, seq: (pressed.value?.seq ?? 0) + 1, motion: motionForFinish(motion, finish) }
  }
}
const sessionBadge = computed<'working' | 'permission' | null>(() =>
  displayState.value === 'working' || displayState.value === 'permission' ? displayState.value : null)

async function runShortcut(shortcut: ConsoleShortcut): Promise<void> {
  if (busy.value) return
  vibrate(10)
  runningShortcutId.value = shortcut.button.id
  try {
    const sceneId = props.scene?.id
    const result = await dashboardStore.executeButtonAction(shortcut.button)
    if (result?.success && sceneId === props.scene?.id) record(shortcut.button.id)
    if (result && !result.success) {
      notificationsStore.error(
        `${shortcut.label} failed`,
        result.message || 'The action did not run',
        result.details || undefined,
      )
    }
  } finally {
    runningShortcutId.value = null
  }
}

// Fit the tiles to the room: pick a column count so every tile fits without
// scrolling, with a readable minimum size; only when even that cannot fit does
// the region scroll. Rows get an explicit height so tiles never balloon.
const tilesEl = ref<HTMLElement | null>(null)
const fit = ref<TileFit | null>(null)
function computeFit(): void {
  const el = tilesEl.value
  const n = visibleShortcuts.value.length
  fit.value = el && n > 0 ? fitTiles(n, el.clientWidth, el.clientHeight) : null
  void nextTick(updateMoreBelow)
}
/** More tiles below the fold: the grid's bottom edge fades so the scroll is discoverable. */
const moreBelow = ref(false)
function updateMoreBelow(): void {
  const el = tilesEl.value
  moreBelow.value = !!el && el.scrollTop + el.clientHeight < el.scrollHeight - 2
}
const fitStyle = computed(() => fit.value
  ? { gridTemplateColumns: `repeat(${fit.value.cols}, minmax(0, ${MAX_TILE_W}px))`, gridAutoRows: `${fit.value.rowH}px` }
  : undefined)
let fitObserver: ResizeObserver | null = null
onMounted(() => {
  if (typeof ResizeObserver !== 'undefined') {
    fitObserver = new ResizeObserver(() => computeFit())
    if (tilesEl.value) fitObserver.observe(tilesEl.value)
  }
  void nextTick(computeFit)
})
onBeforeUnmount(() => fitObserver?.disconnect())
watch(tilesEl, (el, prev) => {
  if (prev) fitObserver?.unobserve(prev)
  if (el) fitObserver?.observe(el)
  void nextTick(computeFit)
})
watch([favoritesActive, selectedId, showsGroups, () => favoriteIds.value.join("\n")], () => {
  if (tilesEl.value) tilesEl.value.scrollTop = 0
  void nextTick(updateMoreBelow)
})
watch(() => visibleShortcuts.value.length, () => void nextTick(computeFit))

trackAgentSurfaceVisibility(
  computed(() => profile.value?.status_source),
  computed(() => isAgentPossiblyRunning.value),
)
</script>

<style scoped>
.mobile-agent-console {
  --agent-accent: #91bcff;
  --muted: #b4c4db;
  --surface: #151f32f2;
  --edge: #849fc540;
  --gap: clamp(8px, 1.4vmin, 14px);
  flex: 1; min-height: 0; min-width: 0;
  display: grid; grid-template-rows: minmax(178px, 1.03fr) minmax(211px, 1fr);
  grid-template-columns: minmax(0, 1fr); gap: var(--gap);
  padding: var(--gap) 12px max(var(--gap), var(--console-bottom, 0px));
  background: #0c14266b; color: #f4f7ff;
  overflow-y: auto; overscroll-behavior: contain;
}
.mobile-agent-console.state-working, .mobile-agent-console.state-ready { --agent-accent: #71eacd; }
.mobile-agent-console.state-permission { --agent-accent: #ffc474; }
.mobile-agent-console.state-offline { --agent-accent: #b6c7e3; }
.mobile-agent-console, .mac-side, .mac-shortcuts, .mac-main, .focus-controls, .mac-recap-text {
  touch-action: pan-y pinch-zoom;
}
.mac-side, .history-panel {
  position: relative; border: 1px solid var(--edge); border-radius: 20px;
  background: var(--surface); color: inherit; text-align: left;
}
.mac-side {
  overflow-y: auto; padding: clamp(14px, 4vmin, 24px);
  background: radial-gradient(ellipse at 95% 0%, color-mix(in srgb, var(--agent-accent) 13%, transparent), transparent 80%), var(--surface);
  border-color: color-mix(in srgb, var(--agent-accent) 36%, var(--edge));
  display: flex; flex-direction: column; gap: clamp(10px, 2vh, 20px);
  transition: border-color .35s ease;
}
.mac-side > * { flex-shrink: 0; }
.focus-wave {
  position: absolute; top: 0; right: 0; width: 53%; max-height: 100px;
  stroke: var(--agent-accent); fill: none; opacity: .9;
  mask-image: linear-gradient(90deg, transparent, black 75%); pointer-events: none;
}
.focus-brand, .focus-status, .focus-meta, .focus-heading, .focus-entry, .focus-time {
  display: flex; align-items: center; gap: 8px; position: relative; min-width: 0;
}
.focus-brand { gap: 10px; }
.focus-brand > img { width: 32px; height: 32px; object-fit: contain; }
.focus-brand > svg { font-size: 1.375rem; }
.focus-name { min-width: 0; max-width: 88%; }
.focus-name strong { display: block; font-size: clamp(17px, 4vmin, 22px); }
.mac-project, .focus-name strong {
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.mac-project { display: block; color: var(--muted); font-size: 0.8125rem; margin-top: 2px; }
.mac-target :deep(.agent-target-chip) { max-width: 100%; min-height: 44px; }
.focus-status, .focus-heading { justify-content: space-between; }
.asb-word { color: var(--agent-accent); font-weight: 700; font-size: 0.875rem; }
.asb-word::before {
  content: ''; display: inline-block; background: currentColor;
  width: 8px; height: 8px; border-radius: 50%; margin-right: 8px; box-shadow: 0 0 12px currentColor;
}
.focus-time, .focus-meta, time, .focus-empty, .focus-heading span {
  font-size: 0.8125rem; color: var(--muted); font-variant-numeric: tabular-nums;
}
.mac-state-label {
  font-size: clamp(21px, 5.9vmin, 32px); font-weight: 720; letter-spacing: -.035em;
  line-height: 1.18; margin: 0; overflow-wrap: anywhere; white-space: pre-wrap;
}
.focus-permission { color: var(--muted); font-size: .9375rem; line-height: 1.4; }
.mac-recap { background: none; border: 0; padding: 0; text-align: left; color: var(--muted); min-height: 44px; }
.mac-recap-label { display: block; font-size: 0.75rem; font-weight: 650; margin-bottom: 4px; }
.mac-recap-text {
  display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical;
  font-size: 0.9375rem; line-height: 1.45; overflow: hidden; overflow-wrap: anywhere;
}
.mac-recap.expanded .mac-recap-text { display: block; white-space: pre-wrap; }
.focus-meta { flex-wrap: wrap; margin-top: auto; overflow-wrap: anywhere; }
.mac-actions-for { border-left: 3px solid var(--link-accent); padding-left: 6px; }
.focus-controls, .mac-main, .mac-actions {
  display: flex; flex-direction: column; min-height: 0; min-width: 0; gap: var(--gap);
}
.focus-controls { overflow-y: auto; }
.mac-main { flex: 1 1 0; overflow: hidden; container-type: inline-size; }
.activity-trigger, .more-tools {
  flex: none; width: 44px; min-height: 44px; border-radius: 14px;
  background: var(--surface); color: var(--muted); border: 1px solid var(--edge);
}
.activity-trigger { margin-left: auto; }
.session-tools .mac-action { width: 100%; margin-top: 8px; background: var(--edge); }
.focus-heading { font-size: clamp(15px, 3.8vmin, 19px); width: 100%; }
.focus-heading svg { margin-left: 4px; }
.focus-entry { font-size: clamp(14px, 3.7vmin, 18px); width: 100%; line-height: 1.35; }
.focus-entry > svg { color: var(--agent-accent); width: 17px; }
time { margin-left: auto; flex-shrink: 0; }
.history-panel { width: min(94vw, 530px); max-height: 84dvh; margin: auto; padding: 16px; overscroll-behavior: contain; }
.history-panel::backdrop { background: #070d1ab0; }
.history-panel .focus-entry { padding: 12px 0; border-bottom: 1px solid var(--edge); overflow-wrap: anywhere; white-space: pre-wrap; }
.history-panel button { color: inherit; border: none; border-radius: 12px; min-height: 44px; min-width: 44px; background: var(--surface); }
.mac-actions { flex: none; }
.focus-primary { display: flex; gap: var(--gap); }
.mac-action {
  flex: 1 1 0; display: flex; align-items: center; justify-content: center;
  min-width: 0; gap: 7px; padding: 6px; border: 1px solid var(--edge); border-radius: 15px;
  font-size: clamp(13px, 3.5vmin, 16px); font-weight: 600;
  background: linear-gradient(140deg, #253248, #1b283df7); color: inherit;
  overflow-wrap: anywhere; line-height: 1.15;
}
.focus-primary .mac-action { min-height: clamp(50px, 8dvh, 76px); font-size: clamp(14px, 3.9vmin, 18px); }
.focus-primary .primary { flex-grow: 1.85; background: var(--agent-accent); color: #071623; border-color: #ffffff2c; font-weight: 720; }
.focus-primary .danger { color: #ff9ba7; background: #2b293a; border-color: transparent; }
.mac-action:disabled { opacity: .65; }
button { font-family: inherit; cursor: pointer; }
button:active:not(:disabled) { filter: brightness(1.13); }
@media (orientation: landscape) {
  .mobile-agent-console { grid-template-rows: minmax(190px, 1fr); grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (orientation: landscape) and (max-height: 540px), (max-height: 625px) and (orientation: portrait) {
  .mobile-agent-console { --gap: 7px; }
  .mac-side { padding: 12px; gap: 6px; }
  .mac-recap:not(.expanded) .mac-recap-label { display: none; }
  .focus-meta { font-size: .75rem; }
  .focus-name:has(.mac-target) { display: flex; align-items: center; gap: 6px; max-width: 86%; }
  .focus-name:has(.mac-target) strong { flex-shrink: 0; max-width: 48%; font-size: 1rem; }
  .mac-target { min-width: 0; }
  .mac-target :deep(.chip-tag) { display: none; }
  .mac-target :deep(.agent-target-chip) { padding-inline: 6px; }
  .mac-state-label { font-size: 1.3125rem; }
  .focus-primary .mac-action { min-height: 48px; }
  .mac-recap-text { font-size: 0.875rem; -webkit-line-clamp: 2; }
  .mac-main { gap: 5px; }
}
.mobile-agent-console.still .mac-side { transition: none; }
@media (prefers-reduced-motion: reduce) {
  .mac-side { transition: none; }
}
@media (orientation: portrait) {
  .mobile-agent-console.no-actions { grid-template-rows: minmax(146px, .52fr) minmax(189px, 1fr); }
}
@media (prefers-reduced-motion: no-preference) {
  .state-working:not(.still) .focus-wave { animation: drift 6s ease-in-out infinite alternate; }
  .mobile-agent-console:not(.still) :is(.mac-actions, .mac-main) { animation: settle .22s ease-out; }
}
@keyframes drift { to { transform: translateY(5px) scaleY(.85); opacity: .78; } }
@keyframes settle { from { opacity: .45; transform: translateY(3px); } }
:global(#app.theme-day .mobile-agent-console) { --surface: #f6f9ffff; --muted: #40516b; background: #e9effa80; }
:global(#app.theme-day .mobile-agent-console .asb-word) { color: #154d5a; }
:global(#app.theme-day .focus-primary .primary) { background: var(--agent-accent); }
:global(#app.theme-day .focus-primary .danger) { color: #9f2637; background: #ffe4eb; }

/* --- Shortcuts --------------------------------------------------------------- */
/* A wrapping grid instead of a horizontal-scroll pill row (DL-069 follow-up):
   a scrolling row hides however many buttons don't fit the first screenful,
   with no visual hint more exist — every shortcut needs to be visible and
   reachable at once, on any phone width, without discovering a scrollbar.
   `auto-fit`/`minmax` reflows the tile count per row to whatever the screen
   actually fits, wrapping to more rows rather than ever hiding a button. */
.mac-shortcuts {
  flex: 1 1 auto;
  min-height: 0;
  display: grid;
  /* JS (computeFit) overrides columns and row height so every tile fits. */
  grid-template-columns: repeat(auto-fit, minmax(84px, 1fr));
  grid-auto-rows: 68px;
  align-content: start;
  gap: 8px;
  min-height: 44px;
  overflow-y: auto;
  overscroll-behavior: contain;
  /* computeFit sizes rows to fill the box exactly when it must scroll; snapping per row
     means a resting scroll never leaves a half-cut tile (DL-166 layout). */
  scroll-snap-type: y mandatory;
}
.mac-shortcuts > * { position: relative; scroll-snap-align: start; }

.mac-shortcut {
  position: relative;
  -webkit-user-select: none;
  user-select: none;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 4px 6px;
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.08);
  color: inherit;
  font-size: clamp(0.8rem, 0.75rem + 0.35vw, 0.95rem);
  font-weight: 600;
  line-height: 1.2;
  text-align: center;
  touch-action: manipulation;
  cursor: pointer;
}

.mac-shortcut-icon {
  font-size: 1.35em;
}

.mac-shortcut-label {
  min-width: 0;
  max-width: 100%;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  overflow: hidden;
}
.mac-shortcuts.compact .mac-shortcut { flex-direction: row; gap: 8px; padding: 4px 10px; }
.mac-shortcuts.compact .mac-shortcut-icon { flex: none; }
/* Keep two lines for labels such as “Review Diff” on compact phones. */
.mac-shortcuts.compact.narrow .mac-shortcut {
  flex-direction: column; gap: 2px; padding: 2px 4px; font-size: .8rem;
}
.mac-shortcuts.compact.narrow .mac-shortcut-icon { font-size: 1.1em; }
.mac-shortcuts.short.narrow .mac-shortcut-icon { display: none; }
.mac-shortcuts.more-below {
  -webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - 18px), transparent);
  mask-image: linear-gradient(to bottom, #000 calc(100% - 18px), transparent);
}

.mac-shortcut.highlighted {
  border-color: var(--agent-accent);
  background: color-mix(in srgb, var(--agent-accent) 28%, transparent);
}

.mac-shortcut:active:not(:disabled) { transform: scale(0.96); }
.mac-shortcut:disabled { opacity: 0.6; cursor: default; }

.mac-nav, .mac-modes, .mac-nav button {
  display: flex; align-items: center;
}
.mac-nav {
  flex: none; min-width: 0; gap: 2px; padding: 3px;
  border: 1px solid var(--edge); border-radius: 16px;
  background: var(--surface);
}
.mac-nav > .agent-cat-chips { order: 1; flex: 1 1 0; min-width: 0; padding: 0; }
.mac-modes { order: 2; flex: 1; gap: 2px; }
.mac-nav button {
  border: 0; border-radius: 12px; padding: 0 8px;
  min-height: 44px; min-width: 44px; gap: 6px; justify-content: center;
  background: transparent; color: var(--muted); cursor: pointer;
  font-size: .875rem; font-weight: 600; white-space: nowrap; touch-action: manipulation;
}
.mac-modes button { flex: 1 0 auto; }
.mac-nav .favorite-edit { order: 3; position: relative; color: var(--agent-accent); }
.favorite-edit::before {
  content: ''; position: absolute; left: 0; width: 1px; height: 22px; background: var(--edge);
}
.mac-modes button[aria-pressed="true"] {
  background: color-mix(in srgb, var(--agent-accent) 17%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--agent-accent) 21%, transparent);
  color: inherit;
}
.mac-modes [data-mode="favorites"] svg { color: #ffce77; }
:global(#app.theme-day .mac-nav .favorite-edit) { color: #2257a0; }
:global(#app.theme-day .mac-modes [data-mode="favorites"] svg) { color: #a35b06; }
.mac-nav button:active { background: var(--edge); }
.mac-nav button:focus-visible { outline: 2px solid var(--agent-accent); outline-offset: -2px; }
.grouped .mac-modes { flex: none; }
.grouped [data-mode="favorites"] span { display: none; }
.mac-nav :deep(.acr-item) { padding-inline: 8px; gap: 5px; }
@container (max-width: 380px) {
  .mac-nav button { padding-inline: 5px; gap: 4px; font-size: .8125rem; }
  .mac-nav :deep(.acr-count), .mac-nav :deep(.acr-icon) { display: none; }
}
@media (orientation: landscape) and (max-height: 340px) {
  .mac-nav { padding-block: 0; }
  .mac-main { gap: 4px; }
}
@container (max-width: 295px) {
  .mac-nav [data-mode="favorites"] span { display: none; }
  .mac-nav button { padding-inline: 3px; }
}
@container (max-width: 245px) {
  .mac-nav { gap: 0; padding-inline: 0; }
  .mac-modes { gap: 0; }
  .mac-nav button { padding: 0; font-size: .75rem; }
}
.mac-link {
  min-width: 0; min-height: 44px; padding: 3px; border-radius: 16px;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 4px; overflow: hidden; overflow-wrap: anywhere;
  border: 1px dashed rgba(148, 163, 184, 0.45);
  background: rgba(148, 163, 184, 0.08);
  color: #a8b3c7;
  font-size: clamp(0.74rem, 0.7rem + 0.3vw, 0.88rem);
  font-weight: 600;
  touch-action: manipulation;
  cursor: pointer;
}

.mac-link:active:not(:disabled) { transform: scale(0.96); }
.mac-link:disabled { opacity: 0.6; cursor: default; }
</style>
