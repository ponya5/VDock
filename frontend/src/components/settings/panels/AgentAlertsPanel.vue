<template>
  <section class="panel" id="agent-alerts">
    <div class="panel-head">
      <h2>Agent attention alerts</h2>
      <span class="spacer"></span>
      <span v-if="hookStatusKnown" class="chip" :class="{ 'chip-ok': installedHookCount > 0 }">
        <FontAwesomeIcon :icon="['fas', installedHookCount === AGENT_HOOK_TARGETS.length ? 'circle-check' : 'circle-half-stroke']" />
        {{ installedHookCount }} of {{ AGENT_HOOK_TARGETS.length }} agents hooked
      </span>
    </div>
    <div class="panel-body">
      <div v-if="keystrokesBlocked" id="mac-accessibility" class="row row-warn" data-testid="mac-accessibility">
        <div class="row-text">
          <span class="label"><FontAwesomeIcon :icon="['fas', 'triangle-exclamation']" /> Let VDock press keys</span>
          <p>macOS blocks VDock's keystrokes until you allow it under Privacy &amp; Security › Accessibility — Claude Code, Grok Build and shortcut buttons can't type until then. Turn on <b>{{ accessibilityApp || 'VDock' }}</b> in the list that opens (macOS lists VDock's server under the app that started it), then press Check again. Already on but still blocked? Switch it off and on again — or remove it with “−” and re-add it — which macOS needs after VDock updates.</p>
        </div>
        <div class="row-control">
          <button type="button" class="btn sm primary" :disabled="!isLocalDevice" @click="openAccessibilitySettings">
            <FontAwesomeIcon :icon="['fas', 'universal-access']" /> Open Accessibility settings
          </button>
          <button type="button" class="btn sm" @click="refreshSetupStatus">Check again</button>
        </div>
      </div>
      <div class="row">
        <div class="row-text">
          <span class="label">Alert me when an agent waits</span>
          <p>Pops a banner — over the dashboard and the screensaver — when a hooked agent needs input or finishes.</p>
        </div>
        <div class="row-control">
          <label class="switch"><span class="sr-only">Agent attention alerts</span><input type="checkbox" :checked="settingsStore.agentAlertsEnabled" @change="toggleAgentAlerts" /><span class="track"></span></label>
        </div>
      </div>
      <div class="row">
        <div class="row-text">
          <span class="label">Glow when an agent is waiting</span>
          <p>Flashes the dashboard frame while any agent session sits idle, rings that scene's pill, and flags the idle session. Tap Snooze on the frame to quiet it for the length set below, or Dismiss to silence it until the agent is idle again.</p>
        </div>
        <div class="row-control">
          <label class="switch"><span class="sr-only">Agent waiting glow</span><input type="checkbox" :checked="settingsStore.agentWaitingGlowEnabled" @change="toggleWaitingGlow" /><span class="track"></span></label>
        </div>
      </div>
      <div class="row" v-if="settingsStore.agentWaitingGlowEnabled">
        <div class="row-text">
          <span class="label">Snooze button</span>
          <p>Show a Snooze button on the waiting bar. Off leaves only Dismiss.</p>
        </div>
        <div class="row-control">
          <label class="switch"><span class="sr-only">Snooze button</span><input type="checkbox" v-model="settingsStore.agentSnoozeEnabled" /><span class="track"></span></label>
        </div>
      </div>
      <div class="row" v-if="settingsStore.agentWaitingGlowEnabled && settingsStore.agentSnoozeEnabled">
        <div class="row-text">
          <span class="label">Snooze length (minutes)</span>
          <p>How long Snooze quiets the glow before a still-idle agent alerts again. 1 to 240.</p>
        </div>
        <div class="row-control">
          <input type="number" min="1" max="240" step="1" v-model.number="settingsStore.agentSnoozeMinutes" class="select w-220" aria-label="Snooze length in minutes" />
        </div>
      </div>
      <div class="row" v-if="settingsStore.agentWaitingGlowEnabled">
        <div class="row-text">
          <span class="label">Waiting alert style</span>
          <p>Flash double-blinks the whole frame — hardest to miss. Pulse breathes softly. Comet runs a light around the edge. Aurora flows two bands of light around it, Sonar pings rings out from the centre, Laser sweeps a scan line down the screen.</p>
        </div>
        <div class="row-control">
          <select v-model="settingsStore.agentWaitingGlowStyle" class="select w-220" aria-label="Waiting alert style">
            <option value="flash">Flash</option>
            <option value="pulse">Pulse</option>
            <option value="orbit">Comet</option>
            <option value="aurora">Aurora</option>
            <option value="sonar">Sonar</option>
            <option value="laser">Laser</option>
          </select>
        </div>
      </div>
      <!-- Live miniature of the chosen style, so picking one is not blind. -->
      <div v-if="settingsStore.agentWaitingGlowEnabled" class="row">
        <div class="row-text">
          <span class="label">Preview</span>
          <p>How the frame looks while an agent is waiting for you.</p>
        </div>
        <div class="row-control">
          <div
            class="alert-preview"
            :class="[`pv-${previewKey}`, { 'pv-still': !settingsStore.animationsEnabled }]"
            data-testid="alert-preview"
            aria-hidden="true"
          >
            <span class="pv-orbit"></span>
            <span class="pv-fx"></span>
            <span class="pv-fx"></span>
            <span class="pv-fx"></span>
            <span class="pv-label">Agent waiting</span>
          </div>
        </div>
      </div>
      <div class="row" v-if="settingsStore.agentAlertsEnabled">
        <div class="row-text">
          <span class="label">Pin waiting agents on the deck</span>
          <p>Keeps a small chip per idle agent under the top bar — tap one to jump straight to that agent's scene.</p>
        </div>
        <div class="row-control">
          <label class="switch"><span class="sr-only">Agent waiting chips</span><input type="checkbox" :checked="settingsStore.agentWaitingDockEnabled" @change="toggleWaitingDock" /><span class="track"></span></label>
        </div>
      </div>
      <div class="row">
        <div class="row-text">
          <span class="label">Mission Control</span>
          <p>The all-sessions dialog: every agent, what it is doing, and Approve / Deny / Prompt in one place. Turn it off to remove the dialog, the Mission Control button on the deck, the dock and the phone menu entry.</p>
        </div>
        <div class="row-control">
          <label class="switch"><span class="sr-only">Mission Control</span><input type="checkbox" :checked="settingsStore.missionControlEnabled" data-testid="mission-control-toggle" @change="toggleMissionControl" /><span class="track"></span></label>
        </div>
      </div>
      <div class="row" v-if="settingsStore.agentAlertsEnabled">
        <div class="row-text">
          <span class="label">Jump to the agent's scene</span>
          <p>When an agent starts waiting for you (idle after a prompt, or a permission dialog), the deck switches to that agent's scene on its own. Off while you're editing.</p>
        </div>
        <div class="row-control">
          <label class="switch"><span class="sr-only">Auto-focus agent scene</span><input type="checkbox" :checked="settingsStore.agentAutoFocusScene" @change="settingsStore.agentAutoFocusScene = !settingsStore.agentAutoFocusScene" /><span class="track"></span></label>
        </div>
      </div>
      <div class="row">
        <div class="row-text">
          <span class="label">Agent hooks</span>
          <p>Adds a state hook to the agent's settings file — <code class="kv-code">{{ selectedHookTarget.settingsFile }}</code> — so the deck knows when it's ready for a prompt, working, or idle. Restart a running session to pick the hook up.</p>
          <p v-if="canRemoveSelectedHook">Removing a hook means VDock stops getting alerts from this agent; your other hooks are untouched.</p>
        </div>
        <div class="row-control hook-picker">
          <select v-model="selectedHookAgent" class="select" aria-label="Agent to hook">
            <option v-for="target in AGENT_HOOK_TARGETS" :key="target.id" :value="target.id">
              {{ target.label }}{{ hookOptionSuffix(target.id) }}
            </option>
          </select>
          <button type="button" class="btn sm" @click="installAgentHook(selectedHookAgent)" :disabled="agentHooks[selectedHookAgent].installing">
            <FontAwesomeIcon :icon="['fas', agentHooks[selectedHookAgent].installing ? 'spinner' : 'plug']" :spin="agentHooks[selectedHookAgent].installing" />
            {{ agentHookButtonLabel(selectedHookAgent) }}
          </button>
          <template v-if="canRemoveSelectedHook">
            <button v-if="!confirmingRemove" type="button" class="btn sm" data-action="remove-hook" :disabled="agentHooks[selectedHookAgent].installing" @click="confirmingRemove = true">
              <FontAwesomeIcon :icon="['fas', 'plug-circle-xmark']" />
              Remove hook
            </button>
            <span v-else class="hook-confirm" role="group" aria-label="Confirm hook removal">
              <span class="hook-confirm-text">Remove?</span>
              <button type="button" class="btn sm danger" data-action="confirm-remove-hook" :disabled="agentHooks[selectedHookAgent].installing" @click="removeAgentHook(selectedHookAgent)">Yes</button>
              <button type="button" class="btn sm" data-action="cancel-remove-hook" @click="confirmingRemove = false">Cancel</button>
            </span>
          </template>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useSettingsStore } from '@/stores/settings'
import { useNotificationsStore } from '@/stores/notifications'
import { useSetupStatus } from '@/composables/useSetupStatus'
import apiClient from '@/api/client'

const settingsStore = useSettingsStore()
const notificationsStore = useNotificationsStore()
const { keystrokesBlocked, accessibilityApp, refresh: refreshSetupStatus } = useSetupStatus()

// The hook files live on the PC VDock runs on; other devices can't edit them.
const isLocalDevice = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)

// --- Agent attention alerts -------------------------------------------------
type HookAgentId = 'claude' | 'cursor' | 'antigravity' | 'codex'

interface AgentHookState {
  /** Whether the backend has answered a status request yet. */
  known: boolean
  installed: boolean
  /** An older install that hooks only some of the events. */
  partial: boolean
  installing: boolean
}

const AGENT_HOOK_TARGETS: ReadonlyArray<{ id: HookAgentId; label: string; settingsFile: string }> = [
  { id: 'claude', label: 'Claude Code', settingsFile: '~/.claude/settings.json' },
  { id: 'cursor', label: 'Grok Build', settingsFile: '~/.cursor/hooks.json' },
  { id: 'antigravity', label: 'Antigravity', settingsFile: '~/.gemini/config/hooks.json' },
  { id: 'codex', label: 'Codex', settingsFile: '~/.codex/config.toml' },
]

function createAgentHookState(): AgentHookState {
  return { known: false, installed: false, partial: false, installing: false }
}

const agentHooks = reactive<Record<HookAgentId, AgentHookState>>(
  Object.fromEntries(AGENT_HOOK_TARGETS.map(t => [t.id, createAgentHookState()])) as Record<HookAgentId, AgentHookState>
)

const selectedHookAgent = ref<HookAgentId>('claude')
const confirmingRemove = ref(false)
watch(selectedHookAgent, () => { confirmingRemove.value = false })

const canRemoveSelectedHook = computed(() => {
  const hookState = agentHooks[selectedHookAgent.value]
  return isLocalDevice && (hookState.installed || hookState.partial)
})

const selectedHookTarget = computed(
  () => AGENT_HOOK_TARGETS.find(t => t.id === selectedHookAgent.value) ?? AGENT_HOOK_TARGETS[0]
)

const installedHookCount = computed(
  () => AGENT_HOOK_TARGETS.filter(t => agentHooks[t.id].installed).length
)

const hookStatusKnown = computed(
  () => AGENT_HOOK_TARGETS.some(t => agentHooks[t.id].known)
)

function hookOptionSuffix(id: HookAgentId): string {
  const state = agentHooks[id]
  if (!state.known) return ''
  if (state.installed) return ' — hooked'
  if (state.partial) return ' — partial'
  return ' — not hooked'
}

// macOS Accessibility (DL-007): the backend shows macOS's own prompt, which
// lists the app that started VDock, and opens the settings pane.
async function openAccessibilitySettings() {
  try {
    const res = await apiClient.post('/system/permissions/accessibility')
    if (res.data?.accessibility === true) {
      notificationsStore.success('VDock can press keys')
      await refreshSetupStatus()
    }
  } catch {
    notificationsStore.error('Could not open System Settings', 'Open Privacy & Security › Accessibility yourself and turn on VDock.')
  }
}

function toggleAgentAlerts() {
  settingsStore.agentAlertsEnabled = !settingsStore.agentAlertsEnabled
}

function toggleWaitingGlow() {
  settingsStore.agentWaitingGlowEnabled = !settingsStore.agentWaitingGlowEnabled
}

// Comet's setting value is 'orbit'; the preview class avoids clashing with its inner light element.
const previewKey = computed(() => {
  const style = settingsStore.agentWaitingGlowStyle ?? 'flash'
  return style === 'orbit' ? 'comet' : style
})

function toggleMissionControl() {
  settingsStore.missionControlEnabled = !settingsStore.missionControlEnabled
}

function toggleWaitingDock() {
  settingsStore.agentWaitingDockEnabled = !settingsStore.agentWaitingDockEnabled
}

function agentHookButtonLabel(agent: HookAgentId): string {
  const hookState = agentHooks[agent]
  if (hookState.partial) return 'Update'
  return hookState.installed ? 'Reinstall' : 'Install'
}

async function fetchAgentHookStatus() {
  try {
    // One call answers for every agent — the dropdown renders its
    // per-agent install state from this.
    const res = await apiClient.get('/agent-events/hook-status', { agent: 'all' })
    const statuses = res.data?.agents ?? {}
    for (const { id } of AGENT_HOOK_TARGETS) {
      const status = statuses[id]
      if (!status) continue
      agentHooks[id].installed = !!status.installed
      agentHooks[id].partial = !!status.partial
      agentHooks[id].known = true
    }
  } catch (error) {
    console.error('Failed to read hook statuses:', error)
  }
}

async function installAgentHook(agent: HookAgentId) {
  const hookState = agentHooks[agent]
  const agentLabel = AGENT_HOOK_TARGETS.find(target => target.id === agent)?.label ?? agent
  hookState.installing = true
  try {
    const res = await apiClient.post('/agent-events/install-hook', null, { params: { agent } })
    if (!res.data?.success) {
      notificationsStore.error('Hook install failed', res.data?.error || 'Unknown error')
      return
    }
    hookState.installed = true
    hookState.partial = false
    hookState.known = true
    // `note` is a one-time step the agent itself demands (Codex: trust the hook with /hooks).
    const note = typeof res.data?.note === 'string' && res.data.note ? ` ${res.data.note}` : ''
    notificationsStore.success(
      `${agentLabel} hook installed`,
      `The deck now follows ${agentLabel}'s state. Restart running ${agentLabel} sessions to pick it up.${note}`
    )
  } catch (e: any) {
    notificationsStore.error('Hook install failed', e?.response?.data?.error || 'Backend unreachable')
  } finally {
    hookState.installing = false
  }
}

async function removeAgentHook(agent: HookAgentId) {
  const hookState = agentHooks[agent]
  const agentLabel = AGENT_HOOK_TARGETS.find(target => target.id === agent)?.label ?? agent
  hookState.installing = true
  try {
    const res = await apiClient.post('/agent-events/uninstall-hook', null, { params: { agent } })
    if (!res.data?.success) {
      notificationsStore.error('Hook removal failed', res.data?.error || 'Unknown error')
      return
    }
    hookState.installed = false
    hookState.partial = false
    notificationsStore.success('Hook removed', `VDock no longer follows ${agentLabel}. Your other hooks are untouched.`)
    void refreshSetupStatus()
  } catch (e: any) {
    notificationsStore.error('Hook removal failed', e?.response?.data?.error || 'Backend unreachable')
  } finally {
    confirmingRemove.value = false
    hookState.installing = false
  }
}

onMounted(fetchAgentHookStatus)
onMounted(refreshSetupStatus)
// Coming back from System Settings: re-check so the warning clears without a manual refresh.
onMounted(() => window.addEventListener('focus', refreshSetupStatus))
onBeforeUnmount(() => window.removeEventListener('focus', refreshSetupStatus))
</script>

<style scoped>
.row-warn .label svg { color: var(--warn); }
.hook-picker {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: flex-end;
}
.hook-picker .select {
  width: auto;
  min-width: 190px;
}
.settings-app .hook-picker .btn.sm { min-height: 44px; min-width: 44px; }
.hook-confirm {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.hook-confirm-text { font-weight: 600; }
.chip-ok {
  border-color: #1f5c41;
  background: rgba(61, 220, 151, 0.09);
  color: #8fe8bd;
}
/* Miniature of AgentWaitingGlow's three frame styles (same timings), in the
   Claude-ish accent. Static when animations are off or motion is reduced. */
.alert-preview {
  --pv-rgb: 217, 119, 87;
  --pv-light-rgb: 244, 170, 140;
  position: relative;
  width: 168px;
  height: 84px;
  border-radius: 8px;
  background: rgba(8, 12, 24, 0.7);
  border: 3px solid rgba(var(--pv-rgb), 0.5);
  box-shadow: inset 0 0 14px rgba(var(--pv-rgb), 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.pv-label { font-size: 0.75rem; opacity: 0.7; }
.pv-orbit, .pv-fx { display: none; }
.alert-preview.pv-flash { animation: pv-flash 2.4s linear infinite; }
.alert-preview.pv-pulse { animation: pv-breathe 2.4s ease-in-out infinite; }
.alert-preview.pv-comet .pv-orbit {
  display: block;
  position: absolute;
  inset: 0;
  border: 3px solid transparent;
  background: conic-gradient(from var(--pv-angle, 0deg), transparent 0turn, transparent 0.62turn,
    rgba(var(--pv-rgb), 0.55) 0.78turn, rgba(var(--pv-light-rgb), 0.95) 0.9turn,
    rgba(var(--pv-rgb), 0.55) 0.99turn, transparent 1turn) border-box;
  -webkit-mask: linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0);
  mask-composite: exclude;
  animation: pv-orbit 4.5s linear infinite;
}
.alert-preview.pv-still,
.alert-preview.pv-still .pv-orbit,
.alert-preview.pv-still .pv-fx { animation: none; }
.alert-preview.pv-still { border-color: rgba(var(--pv-rgb), 0.85); }

/* Aurora: two light bands flowing round the frame. */
.alert-preview.pv-aurora { border-color: rgba(var(--pv-rgb), 0.6); }
.alert-preview.pv-aurora .pv-fx:nth-of-type(2) {
  display: block; position: absolute; inset: 0; border: 4px solid transparent;
  background: conic-gradient(from var(--pv-angle, 0deg), rgba(var(--pv-rgb), 0.25) 0turn,
    rgba(var(--pv-light-rgb), 0.95) 0.15turn, rgba(var(--pv-rgb), 0.25) 0.5turn,
    rgba(var(--pv-light-rgb), 0.95) 0.65turn, rgba(var(--pv-rgb), 0.25) 1turn) border-box;
  -webkit-mask: linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0);
  mask-composite: exclude;
  animation: pv-orbit 7s linear infinite;
}
/* Sonar: rings ping out from the middle. */
.alert-preview.pv-sonar { border-color: rgba(var(--pv-rgb), 0.6); }
.alert-preview.pv-sonar .pv-fx {
  display: block; position: absolute; inset: 0; border: 2px solid rgba(var(--pv-light-rgb), 0.9);
  border-radius: 6px; opacity: 0; animation: pv-sonar 3.6s cubic-bezier(0.15, 0.6, 0.35, 1) infinite;
}
.alert-preview.pv-sonar .pv-fx:nth-of-type(3) { animation-delay: 1.2s; }
.alert-preview.pv-sonar .pv-fx:nth-of-type(4) { animation-delay: 2.4s; }
/* Laser: a scan line sweeps top to bottom. */
.alert-preview.pv-laser { border-color: rgba(var(--pv-rgb), 0.6); }
.alert-preview.pv-laser .pv-fx:nth-of-type(2) {
  display: block; position: absolute; left: 0; right: 0; top: 0; height: 34px;
  background: linear-gradient(to bottom, transparent, rgba(var(--pv-rgb), 0.18) 55%, rgba(var(--pv-light-rgb), 0.75) 94%, #fff 100%);
  box-shadow: 0 3px 12px rgba(var(--pv-light-rgb), 0.8);
  animation: pv-laser 3s cubic-bezier(0.45, 0, 0.3, 1) infinite;
}
@keyframes pv-sonar { 0% { transform: scale(0.15); opacity: 0.95; } 100% { transform: scale(1.02); opacity: 0; } }
@keyframes pv-laser { from { transform: translateY(-100%); } to { transform: translateY(90px); } }

@property --pv-angle { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
@keyframes pv-orbit { to { --pv-angle: 1turn; } }
@keyframes pv-flash {
  0%, 12%, 26%, 100% { border-color: rgba(var(--pv-rgb), 0.4); box-shadow: inset 0 0 12px rgba(var(--pv-rgb), 0.3); }
  4%, 17% { border-color: rgba(var(--pv-light-rgb), 1); box-shadow: inset 0 0 28px rgba(var(--pv-rgb), 0.75); }
}
@keyframes pv-breathe {
  0%, 100% { border-color: rgba(var(--pv-rgb), 0.5); box-shadow: inset 0 0 14px rgba(var(--pv-rgb), 0.35); }
  50% { border-color: rgba(var(--pv-rgb), 0.95); box-shadow: inset 0 0 26px rgba(var(--pv-rgb), 0.6); }
}
@media (prefers-reduced-motion: reduce) {
  .alert-preview, .alert-preview .pv-orbit { animation: none !important; }
}
</style>
