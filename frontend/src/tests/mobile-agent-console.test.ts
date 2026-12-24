// DL-065: the mobile agent console — a portrait phone surface for talking to
// a coding agent. The session composable is stubbed so each test pins one
// agent state and checks what the phone offers in it.
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { computed, ref } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import type { AgentStateName, AppProfileDto } from '@/api/appProfiles'
import type { AgentStateEntry } from '@/services/agentState'
import type { Button, Scene } from '@/types'
import MobileAgentConsole from '@/components/MobileAgentConsole.vue'
import { resetAgentSceneViews, useAgentSceneView } from '@/composables/useAgentSceneView'

const sessionState = {
  profile: ref<Partial<AppProfileDto> | null>(null),
  stateEntry: ref<Partial<AgentStateEntry> | undefined>(undefined),
  currentState: ref<AgentStateName>('ready'),
  isAgentPossiblyRunning: ref(true),
  isAgentDetected: ref(true),
}
const sendPrompt = vi.fn()
const runAction = vi.fn()
const executeButtonAction = vi.fn()
const notifyError = vi.fn()

vi.mock('@/composables/useAgentSession', () => ({
  useAgentSession: () => ({
    profile: computed(() => sessionState.profile.value),
    stateEntry: computed(() => sessionState.stateEntry.value),
    currentState: computed(() => sessionState.currentState.value),
    stateLabel: computed(() => `label-${sessionState.currentState.value}`),
    isAgentDetected: computed(() => sessionState.isAgentDetected.value),
    isAgentPossiblyRunning: computed(() => sessionState.isAgentPossiblyRunning.value),
    visibleActions: computed(() => [
      { id: 'cc_submit', label: 'Submit', icon: 'paper-plane', description: '', isPrimary: true },
      { id: 'cc_clear', label: 'Clear', icon: 'eraser', description: '', isPrimary: false },
    ]),
    runningActionId: ref(null),
    runAction,
    sendPrompt,
  }),
  trackAgentSurfaceVisibility: vi.fn(),
}))

// DL-071 session targeting — stubbed so each test controls the session list.
const targetState = {
  sessions: ref<{ pid: number; hwnd: number; title: string; cwd: string | null; project: string; state: string | null }[]>([]),
  pinnedPid: ref<number | null>(null),
  resolvedPid: ref<number | null>(null),
}
const setTargetMock = vi.fn()
const identifyMock = vi.fn()

vi.mock('@/composables/useAgentTargets', () => ({
  useAgentTargets: () => ({
    sessions: computed(() => targetState.sessions.value),
    sessionRows: computed(() =>
      targetState.sessions.value.map(s => ({
        ...s,
        label: s.project || s.title || `pid ${s.pid}`,
      }))
    ),
    pinnedPid: computed(() => targetState.pinnedPid.value),
    resolvedPid: computed(() => targetState.resolvedPid.value),
    effectiveSession: computed(() => null),
    targetLabel: computed(() => 'Auto'),
    refresh: vi.fn(),
    setTarget: setTargetMock,
    identify: identifyMock,
  }),
  profileSessionMarker: (p: any) =>
    p?.commands?.find((c: any) => c.session_marker)?.session_marker ?? null,
}))

vi.mock('@/stores/dashboard', () => ({
  useDashboardStore: () => ({ executeButtonAction }),
}))

const settingsState = {
  agentWaitingGlowEnabled: ref<boolean | undefined>(true),
}

vi.mock('@/stores/settings', () => ({
  useSettingsStore: () => ({
    agentWaitingGlowEnabled: settingsState.agentWaitingGlowEnabled.value,
  }),
}))

vi.mock('@/stores/notifications', () => ({
  useNotificationsStore: () => ({ error: notifyError }),
}))

function makeButton(id: string, label: string, actionType: string): Button {
  return {
    id,
    label,
    icon: ['fas', 'terminal'],
    action: { type: actionType, config: {} } as Button['action'],
    shape: 'rounded',
    position: { row: 0, col: 0 },
    size: { rows: 1, cols: 1 },
    enabled: true,
  } as Button
}

const CLAUDE_SCENE = {
  id: 'scene-claude',
  name: 'Claude Code',
  pages: [{
    id: 'page-1',
    name: 'Main',
    grid_config: { rows: 2, cols: 4 },
    buttons: [
      makeButton('open', 'Open Claude', 'claude_continue'),
      makeButton('review', 'Review', 'cc_prompt'),
      makeButton('next', 'Next Page', 'next_page'),
    ],
  }],
} as Scene

// DL-166: a scene whose buttons split into several categories (Session / Mode & Model / Context / Links).
const RICH_SCENE = {
  id: 'scene-rich',
  name: 'Claude Code',
  pages: [{
    id: 'page-1',
    name: 'Main',
    grid_config: { rows: 2, cols: 4 },
    buttons: [
      makeButton('open', 'Open Claude', 'claude_continue'),
      makeButton('int', 'Interrupt', 'cc_interrupt'),
      makeButton('mode', 'Mode', 'cc_mode'),
      makeButton('clear', 'New Session', 'cc_clear'),
      makeButton('compact', 'Compact', 'cc_compact'),
      makeButton('docs', 'Docs', 'url'),
    ],
  }],
} as Scene

function mountConsole(scene: Scene = CLAUDE_SCENE) {
  return mount(MobileAgentConsole, {
    props: { scene },
    global: { stubs: { FontAwesomeIcon: true } },
  })
}

beforeEach(() => {
  // DL-166: tests that count every tile read the All view; Groups has its own cases below.
  resetAgentSceneViews()
  useAgentSceneView(ref('scene-claude')).setMode('all')
  useAgentSceneView(ref('scene-rich')).setMode('groups')
  sessionState.profile.value = { id: 'claude-code', label: 'Claude Code', prompt_command: 'cc_prompt', status_source: 'claude' }
  sessionState.stateEntry.value = { prompt: 'Fix the tests', reply: 'All 12 tests pass now.', project: 'VDock2', message: '' }
  sessionState.currentState.value = 'ready'
  sessionState.isAgentPossiblyRunning.value = true
  sessionState.isAgentDetected.value = true
  settingsState.agentWaitingGlowEnabled.value = true
  targetState.sessions.value = []
  targetState.pinnedPid.value = null
  targetState.resolvedPid.value = null
  setTargetMock.mockReset()
  identifyMock.mockReset()
  sendPrompt.mockReset()
  runAction.mockReset()
  executeButtonAction.mockReset()
  notifyError.mockReset()
})

describe('MobileAgentConsole', () => {
  it('never renders a conversation card — the deck is control-only', () => {
    sessionState.stateEntry.value = { prompt: 'Fix it', reply: '<b>done</b>', project: 'VDock2', message: '' }
    const wrapper = mountConsole()
    expect(wrapper.find('.mac-conversation').exists()).toBe(false)
    expect(wrapper.find('.mac-message').exists()).toBe(false)
    expect(wrapper.find('.mac-project').text()).toContain('VDock2')
  })

  it('offers the scene buttons as shortcuts, without page navigation', () => {
    const labels = mountConsole().findAll('.mac-shortcut').map(node => node.text())
    expect(labels).toEqual(['Open Claude', 'Review'])
  })

  it('shows the hook detail message in the status line on a permission prompt', () => {
    sessionState.currentState.value = 'permission'
    sessionState.stateEntry.value = { message: 'Claude needs your permission to use Bash', prompt: '', reply: '' }
    const wrapper = mountConsole()
    expect(wrapper.find('.mac-state-label').text()).toContain('permission to use Bash')
  })

  // DL-007: no hook + app scanning off left nothing "observable" but the
  // session list itself — the card said "No open session" beside a chip
  // naming the live session.
  it('reads "Session running" when only the session list sees the agent', () => {
    sessionState.stateEntry.value = undefined
    sessionState.isAgentDetected.value = false
    targetState.sessions.value = [{ pid: 4268, hwnd: 4268, title: 'Cursor \u2014 VDock', cwd: '/Users/you/VDock', project: 'VDock', state: null }]
    expect(mountConsole().find('.mac-state-label').text()).toBe('Session running')
  })

  it('still says "No open session" when nothing at all sees the agent', () => {
    sessionState.stateEntry.value = undefined
    sessionState.isAgentDetected.value = false
    expect(mountConsole().find('.mac-state-label').text()).toBe('No open session')
  })

  it('never renders a text composer — actions and shortcuts are the only controls', () => {
    expect(mountConsole().find('form').exists()).toBe(false)
    expect(mountConsole().find('textarea').exists()).toBe(false)
  })

  it('points at the launch shortcut when the agent is not running, with no filler card', () => {
    sessionState.isAgentPossiblyRunning.value = false
    sessionState.stateEntry.value = undefined
    const wrapper = mountConsole()
    expect(wrapper.find('.mac-conversation').exists()).toBe(false)
    expect(wrapper.find('.mac-actions').exists()).toBe(false)
    expect(wrapper.find('.mac-shortcut.highlighted').text()).toBe('Open Claude')
  })

  it('keeps shortcuts visible through approval and stores deduplicated updates in history', async () => {
    sessionState.currentState.value = 'working'
    sessionState.stateEntry.value = { message: 'Checking the layout', ts: 100 }
    const wrapper = mountConsole()
    sessionState.stateEntry.value = { message: 'Checking the layout', ts: 101 }
    await flushPromises()
    expect(wrapper.find('.focus-activity').exists()).toBe(false)
    expect(wrapper.find('.mac-side .activity-trigger').exists()).toBe(true)
    expect(wrapper.findAll('.mac-side .focus-entry')).toHaveLength(1)
    sessionState.currentState.value = 'permission'
    sessionState.stateEntry.value = { message: 'Run tests?', ts: 102 }
    await flushPromises()
    expect(wrapper.get('.mac-main').isVisible()).toBe(true)
    expect(wrapper.find('.asb-word').text()).toBe('Needs approval')
    expect(wrapper.findAll('.mac-side .focus-entry span').map(el => el.text()))
      .toEqual(['Run tests?', 'Checking the layout'])
  })

  it('opens Grok Build directly on shortcuts with session actions pinned', () => {
    sessionState.profile.value = { id: 'cursor', label: 'Grok Build', status_source: 'cursor' }
    sessionState.currentState.value = 'working'
    const buttons = ['Submit', 'Cursor Chat', 'Accept Diff', 'Command Palette'].map(label =>
      makeButton(label, label, 'hotkey'))
    const wrapper = mountConsole({ ...RICH_SCENE, id: 'grok', name: 'Grok Build',
      pages: [{ ...RICH_SCENE.pages[0], buttons }] })
    expect(wrapper.findAll('[data-category]').map(el => el.attributes('data-category')))
      .toEqual(['session', 'prompts', 'review', 'tools'])
    expect(wrapper.get('.mac-shortcuts').isVisible()).toBe(true)
    expect(wrapper.get('.focus-primary').isVisible()).toBe(true)
    expect(wrapper.find('.focus-controls .focus-activity').exists()).toBe(false)
    expect(wrapper.find('.focus-controls .history-panel[aria-label="Recent activity"]').exists()).toBe(false)
  })

  it('runs a state action and a shortcut', async () => {
    executeButtonAction.mockResolvedValue({ success: true })
    const wrapper = mountConsole()
    await wrapper.find('.mac-action.primary').trigger('click')
    expect(runAction).toHaveBeenCalledWith(expect.objectContaining({ id: 'cc_submit' }))
    expect(wrapper.get('.mac-main').isVisible()).toBe(true)
    await wrapper.findAll('.mac-shortcut')[1].trigger('click')
    await flushPromises()
    expect(executeButtonAction).toHaveBeenCalledWith(expect.objectContaining({ id: 'review' }))
  })

  // --- DL-166: Groups / All ------------------------------------------------

  it('keeps Edit beside the view controls and edits the selection without running actions', async () => {
    const wrapper = mountConsole({ ...RICH_SCENE, id: 'toolbar-test' })
    await wrapper.get('.mac-nav [data-mode="favorites"]').trigger('click')
    const dialog = wrapper.get('dialog[aria-labelledby="favorites-title"]').element as HTMLDialogElement
    dialog.showModal = () => { dialog.open = true }
    dialog.close = () => { dialog.open = false }
    await wrapper.get('.mac-nav [aria-label="Edit favorites"]').trigger('click')
    expect(dialog.open).toBe(true)
    await wrapper.get('[aria-label="Move Interrupt up"]').trigger('click')
    await wrapper.get('[aria-label="Remove Compact"]').trigger('click')
    expect(wrapper.find('[aria-label="Add Compact"]').exists()).toBe(true)
    await wrapper.get('.commit .save').trigger('click')
    expect(dialog.open).toBe(false)
    expect(wrapper.get('.mac-shortcut').text()).toBe('Interrupt')
    expect(wrapper.get('.mac-shortcuts').text()).not.toContain('Compact')
    expect(executeButtonAction).not.toHaveBeenCalled()
    await wrapper.get('.mac-nav [data-mode="all"]').trigger('click')
    expect(wrapper.get('.mac-shortcuts').text()).toContain('Compact')
  })

  it('groups mode shows the chips and only the selected group tiles', async () => {
    const wrapper = mountConsole(RICH_SCENE)
    const chips = wrapper.findAll('.agent-cat-chips [role="tab"]')
    expect(chips.map(c => c.attributes('data-category'))).toEqual(['session', 'control', 'context', 'links'])
    expect(wrapper.findAll('.mac-shortcut').map(n => n.text())).toEqual(['Open Claude', 'Interrupt'])
    expect(wrapper.find('.mac-link').exists()).toBe(false)

    await wrapper.find('[data-category="context"]').trigger('click')
    expect(wrapper.findAll('.mac-shortcut').map(n => n.text())).toEqual(['New Session', 'Compact'])
  })

  it('the links category renders with the quiet .mac-link style', async () => {
    const wrapper = mountConsole(RICH_SCENE)
    await wrapper.find('[data-category="links"]').trigger('click')
    expect(wrapper.findAll('.mac-shortcut')).toHaveLength(0)
    expect(wrapper.findAll('.mac-link').map(n => n.text())).toEqual(['Docs'])
  })

  it('switching to All restores every tile and the links, and back to Groups restores the category', async () => {
    const wrapper = mountConsole(RICH_SCENE)
    await wrapper.find('[data-category="context"]').trigger('click')
    await wrapper.find('[data-testid="agent-view-toggle"] [data-mode="all"]').trigger('click')
    expect(wrapper.find('.agent-cat-chips').exists()).toBe(false)
    expect(wrapper.findAll('.mac-shortcut').map(n => n.text())).toEqual(['Open Claude', 'Interrupt', 'Mode', 'New Session', 'Compact'])
    expect(wrapper.findAll('.mac-shortcuts .mac-link').map(n => n.text())).toEqual(['Docs'])

    await wrapper.find('[data-testid="agent-view-toggle"] [data-mode="groups"]').trigger('click')
    expect(wrapper.find('[data-category="context"]').attributes('aria-selected')).toBe('true')
    expect(wrapper.findAll('.mac-shortcut').map(n => n.text())).toEqual(['New Session', 'Compact'])
  })

  it('keeps Favorites and All without Groups when the scene has fewer than two categories', () => {
    const wrapper = mountConsole(CLAUDE_SCENE)
    expect(wrapper.find('[data-mode="groups"]').exists()).toBe(false)
    expect(wrapper.find('[data-mode="favorites"]').exists()).toBe(true)
    expect(wrapper.find('.agent-cat-chips').exists()).toBe(false)
  })

  it('the banner card reflects the state with its word and glyph', () => {
    sessionState.currentState.value = 'working'
    const wrapper = mountConsole()
    expect(wrapper.find('[data-testid="agent-status-banner"]').classes()).toContain('state-working')
    expect(wrapper.find('.asb-word').text()).toBe('Working')
  })

  // --- DL-166 layout: recap (what it is on / what it last said) --------------

  it('recaps the prompt while working and the last reply (as plain text) when ready', async () => {
    sessionState.currentState.value = 'working'
    sessionState.stateEntry.value = { prompt: 'Fix the login bug', reply: '<b>done</b>', project: 'VDock2', message: '' }
    const working = mountConsole()
    expect(working.find('[data-testid="agent-recap"]').text()).toContain('Working on')
    expect(working.find('.mac-recap-text').text()).toBe('Fix the login bug')

    sessionState.currentState.value = 'ready'
    const ready = mountConsole()
    const recap = ready.find('[data-testid="agent-recap"]')
    expect(recap.text()).toContain('Last reply')
    expect(ready.find('.mac-recap-text').text()).toBe('<b>done</b>')
    expect(ready.find('.mac-recap-text b').exists()).toBe(false)
    expect(recap.attributes('aria-expanded')).toBe('false')
    await recap.trigger('click')
    expect(recap.attributes('aria-expanded')).toBe('true')
  })

  it('shows no recap on a permission prompt or with nothing to say', () => {
    sessionState.currentState.value = 'permission'
    expect(mountConsole().find('[data-testid="agent-recap"]').exists()).toBe(false)
    sessionState.currentState.value = 'ready'
    sessionState.stateEntry.value = { prompt: '', reply: '   ', project: 'VDock2', message: '' }
    expect(mountConsole().find('[data-testid="agent-recap"]').exists()).toBe(false)
  })

  // --- DL-071: session target picker ---------------------------------------

  const TWO_SESSIONS = [
    { pid: 100, hwnd: 9001, title: 'wt A', cwd: 'C:\\repos\\projA', project: 'projA', state: 'working' },
    { pid: 200, hwnd: 9002, title: 'wt B', cwd: 'C:\\repos\\projB', project: 'projB', state: 'ready', prompted: true },
  ]

  function profileWithMarker() {
    sessionState.profile.value = {
      id: 'claude-code', label: 'Claude Code', prompt_command: 'cc_prompt',
      status_source: 'claude', commands: [{ session_marker: 'claude' }],
    } as AppProfileDto
  }

  /** The picker's listbox is teleported to <body> — query the DOM, and when
      an earlier test left a popover open take the newest one. */
  async function openPicker(wrapper: ReturnType<typeof mountConsole>) {
    await wrapper.find('.agent-target-chip').trigger('click')
    const pops = document.body.querySelectorAll('.agent-target-pop')
    const pop = pops[pops.length - 1] as HTMLElement
    return {
      rows: [...pop.querySelectorAll('.agent-target-row')] as HTMLElement[],
      picks: [...pop.querySelectorAll('.row-pick')] as HTMLElement[],
    }
  }

  it('hides the session chip only when no sessions exist', () => {
    profileWithMarker()
    // Zero sessions → hidden; one session → chip shows the current target.
    expect(mountConsole().find('.agent-target-chip').exists()).toBe(false)
    targetState.sessions.value = [TWO_SESSIONS[0]]
    expect(mountConsole().find('.agent-target-chip').exists()).toBe(true)
  })

  it('lists sessions in the sheet and pins the tapped one', async () => {
    profileWithMarker()
    targetState.sessions.value = TWO_SESSIONS
    targetState.resolvedPid.value = 200

    const wrapper = mountConsole()
    const { rows, picks } = await openPicker(wrapper)
    expect(rows).toHaveLength(3) // Auto + 2 sessions
    expect(rows[0].textContent).toContain('Auto')
    expect(rows[1].textContent).toContain('projA')
    expect(rows[2].textContent).toContain('projB')
    // The auto-resolved session carries the marker while nothing is pinned.
    expect(rows[2].querySelector('.row-tag')?.textContent).toBe('auto')

    picks[2].click()
    await flushPromises()
    expect(setTargetMock).toHaveBeenCalledWith(200)
    // Pinning flashes the real window — "this one" made visible.
    expect(identifyMock).toHaveBeenCalledWith(200)
  })

  it('tapping the pinned session releases back to Auto', async () => {
    profileWithMarker()
    targetState.sessions.value = TWO_SESSIONS
    targetState.pinnedPid.value = 100

    const wrapper = mountConsole()
    const { rows, picks } = await openPicker(wrapper)
    expect(rows[1].classList.contains('active')).toBe(true)

    picks[1].click()
    await flushPromises()
    expect(setTargetMock).toHaveBeenCalledWith(null)
    // Releasing to Auto doesn't flash anything — nothing was armed.
    expect(identifyMock).not.toHaveBeenCalled()
  })

  it('tapping Auto unpins without flashing', async () => {
    profileWithMarker()
    targetState.sessions.value = TWO_SESSIONS
    targetState.pinnedPid.value = 100

    const wrapper = mountConsole()
    const { picks } = await openPicker(wrapper)
    picks[0].click()
    await flushPromises()
    expect(setTargetMock).toHaveBeenCalledWith(null)
    expect(identifyMock).not.toHaveBeenCalled()
  })

  // --- DL-080 follow-up: idle sessions get the waiting ring ---------------

  it('rings idle sessions with the waiting class and drops it when the setting is off', async () => {
    profileWithMarker()
    targetState.sessions.value = TWO_SESSIONS

    const wrapper = mountConsole()
    const { rows } = await openPicker(wrapper)
    expect(rows[1].classList.contains('waiting')).toBe(false)
    expect(rows[2].classList.contains('waiting')).toBe(true)

    settingsState.agentWaitingGlowEnabled.value = false
    const off = mountConsole()
    const { rows: offRows } = await openPicker(off)
    expect(offRows[2].classList.contains('waiting')).toBe(false)
  })
})
