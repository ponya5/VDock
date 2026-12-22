// Agent alert chime: plays on "needs permission" and "finished, waiting", on its own switch.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { nextTick, reactive } from 'vue'

const states = reactive<Record<string, { state: string; project?: string }>>({})
vi.mock('@/services/agentState', () => ({ agentStates: states }))
vi.mock('@/services/agentAlerts', () => ({ sourceLabelFor: (s: string) => s }))
const play = vi.fn()
vi.mock('@/services/agentAlertSound', async (orig) => {
  const real = await orig<typeof import('@/services/agentAlertSound')>()
  return { ...real, playAgentChime: (k: string) => play(k) }
})

import { chimeForChange } from '@/services/agentAlertSound'
import { SETTINGS_DEFAULTS } from '@/stores/settings'

describe('chimeForChange', () => {
  it('chimes for permission and for working -> ready', () => {
    expect(chimeForChange('working', 'permission')).toBe('permission')
    expect(chimeForChange('ready', 'permission')).toBe('permission')
    expect(chimeForChange('working', 'ready')).toBe('idle')
  })
  it('stays quiet on first sighting, no change, or starting work', () => {
    expect(chimeForChange(undefined, 'permission')).toBeNull()
    expect(chimeForChange(undefined, 'ready')).toBeNull()
    expect(chimeForChange('permission', 'permission')).toBeNull()
    expect(chimeForChange('ready', 'working')).toBeNull()
    expect(chimeForChange('permission', 'ready')).toBeNull()
  })
})

describe('agent chime wiring', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
    play.mockClear()
    for (const k of Object.keys(states)) delete states[k]
  })
  afterEach(() => vi.useRealTimers())

  it('is off by default', () => {
    expect(SETTINGS_DEFAULTS.agentAlertSound).toBe(false)
  })

  it('plays once per change when on, permission winning over idle', async () => {
    vi.resetModules()
    const { startAgentToasts } = await import('@/services/agentToasts')
    const { useSettingsStore: store } = await import('@/stores/settings')
    const settings = store()
    settings.agentAlertSound = true
    states.claude = { state: 'working' }
    states.cursor = { state: 'working' }
    startAgentToasts()
    vi.advanceTimersByTime(5000)

    states.claude.state = 'ready'
    states.cursor.state = 'permission'
    await nextTick()
    expect(play).toHaveBeenCalledTimes(1)
    expect(play).toHaveBeenCalledWith('permission')

    settings.agentAlertSound = false
    states.claude.state = 'working'
    await nextTick()
    states.claude.state = 'ready'
    await nextTick()
    expect(play).toHaveBeenCalledTimes(1)
  })
})

