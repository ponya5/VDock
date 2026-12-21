import { test, expect, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useDashboardStore } from '../stores/dashboard'
import type { Profile } from '@/types'

vi.mock('@/api/client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(() => Promise.resolve({ data: { success: true } })),
    delete: vi.fn()
  }
}))

function makeProfile(): Profile {
  return {
    id: 'profile-1',
    name: 'Test Profile',
    description: '',
    theme: 'default',
    scenes: [{
      id: 'scene-custom',
      name: 'Custom Scene',
      pages: [{
        id: 'page-1',
        name: 'Page 1',
        buttons: [],
        grid_config: { rows: 4, cols: 5 }
      }]
    }]
  } as Profile
}

test('setProfile appends a default scene, keeping the original scene at index 0', () => {
  setActivePinia(createPinia())
  const store = useDashboardStore()

  store.setProfile(makeProfile())

  const scenes = store.currentProfile!.scenes
  expect(scenes[0].id).toBe('scene-custom')
  expect(scenes.filter((s) => s.isDefault)).toHaveLength(1)
  // DL-079: backfilled factory seeds now sit after the appended default
  // scene — the invariant is "index 0 untouched, exactly one isDefault",
  // not "default is last".
  expect(scenes[1].isDefault).toBe(true)
})

test('setProfile does not insert a second default scene on reload', () => {
  setActivePinia(createPinia())
  const store = useDashboardStore()

  store.setProfile(makeProfile())
  const firstLoadSceneCount = store.currentProfile!.scenes.length

  // Reload the same (now-migrated) profile
  store.setProfile(JSON.parse(JSON.stringify(store.currentProfile)))

  expect(store.currentProfile!.scenes).toHaveLength(firstLoadSceneCount)
  expect(store.currentProfile!.scenes.filter((s) => s.isDefault)).toHaveLength(1)
})

// DL-079: profiles created before a factory scene existed get it appended on
// load — once. The factorySeedsApplied marker makes it one-shot so a deleted
// seed stays deleted, and a same-named scene counts as present.
test('setProfile backfills missing factory scenes exactly once', () => {
  setActivePinia(createPinia())
  const store = useDashboardStore()

  store.setProfile(makeProfile())

  const names = store.currentProfile!.scenes.map((s) => s.name)
  // DL-100: the out-of-box set is Media + Claude Code — Cursor and Websites
  // are no longer seeded or backfilled.
  expect(names).toEqual(['Custom Scene', 'Media', 'Claude Code'])
  expect(store.currentProfile!.factorySeedsApplied).toEqual(['claude-code'])

  store.setProfile(JSON.parse(JSON.stringify(store.currentProfile)))
  expect(store.currentProfile!.scenes.map((s) => s.name)).toEqual(names)
})

test('a factory scene deleted by the user stays deleted', () => {
  setActivePinia(createPinia())
  const store = useDashboardStore()
  store.setProfile(makeProfile())

  const claudeCode = store.currentProfile!.scenes.find((s) => s.name === 'Claude Code')!
  store.removeScene(claudeCode.id)

  store.setProfile(JSON.parse(JSON.stringify(store.currentProfile)))
  expect(store.currentProfile!.scenes.some((s) => s.name === 'Claude Code')).toBe(false)
})

test('a same-named custom scene counts as the factory seed already present', () => {
  setActivePinia(createPinia())
  const store = useDashboardStore()
  const profile = makeProfile()
  profile.scenes.push({
    id: 'scene-myclaude',
    name: 'Claude Code',
    pages: [{ id: 'p1', name: 'P1', buttons: [], grid_config: { rows: 1, cols: 1 } }]
  } as any)

  store.setProfile(profile)

  const claudeScenes = store.currentProfile!.scenes.filter((s) => s.name === 'Claude Code')
  expect(claudeScenes).toHaveLength(1)
  expect(claudeScenes[0].id).toBe('scene-myclaude')
  expect(store.currentProfile!.factorySeedsApplied).toContain('claude-code')
})

test('resetScene restores a mutated default scene to the factory layout', () => {
  setActivePinia(createPinia())
  const store = useDashboardStore()
  store.setProfile(makeProfile())

  const defaultScene = store.currentProfile!.scenes.find((s) => s.isDefault)!
  const originalButtonCount = defaultScene.pages[0].buttons.length

  // Mutate it
  defaultScene.name = 'Wrecked'
  defaultScene.pages[0].buttons = []
  defaultScene.color = '#000000'

  store.resetScene(defaultScene.id)

  const restored = store.currentProfile!.scenes.find((s) => s.id === defaultScene.id)!
  expect(restored.name).toBe('Media')
  expect(restored.pages[0].buttons).toHaveLength(originalButtonCount)
  expect(restored.isDefault).toBe(true)
  expect(restored.id).toBe(defaultScene.id) // id preserved across reset
})

test('resetScene is a no-op for a non-default scene', () => {
  setActivePinia(createPinia())
  const store = useDashboardStore()
  store.setProfile(makeProfile())

  const customScene = store.currentProfile!.scenes.find((s) => s.id === 'scene-custom')!
  const before = JSON.parse(JSON.stringify(customScene))

  store.resetScene('scene-custom')

  const after = store.currentProfile!.scenes.find((s) => s.id === 'scene-custom')!
  expect(after).toEqual(before)
})

// DL-066 follow-up: profiles created before the Cursor scene fix must not
// stay stuck on the old layout forever — setProfile auto-upgrades an
// untouched legacy Cursor scene on every load, in place.
function legacyCursorScene() {
  const legacyActionTypes = [
    'cursor_composer', 'cursor_chat', 'cursor_inline_edit', 'cursor_command_palette',
    'cursor_accept', 'cursor_reject', 'cursor_toggle_terminal', 'cursor_quick_open'
  ]
  return {
    id: 'scene-legacy-cursor',
    name: 'Cursor',
    icon: 'i-cursor',
    color: '#1f6fd1',
    pages: [{
      id: 'page-legacy-cursor',
      name: 'Page 1',
      grid_config: { rows: 3, cols: 5 },
      buttons: legacyActionTypes.map((type, index) => ({
        id: `btn-${index}`,
        label: type,
        icon: ['fas', 'star'] as [string, string],
        icon_type: 'fontawesome' as const,
        shape: 'rounded' as const,
        size: { rows: 1, cols: 1 },
        enabled: true,
        position: { row: Math.floor(index / 4), col: index % 4 },
        action: { type, config: {} }
      }))
    }]
  }
}

test('setProfile auto-upgrades an untouched legacy Cursor scene to the current layout', () => {
  setActivePinia(createPinia())
  const store = useDashboardStore()
  const profile = makeProfile()
  profile.scenes = [...profile.scenes, legacyCursorScene() as any]

  store.setProfile(profile)

  const cursorScene = store.currentProfile!.scenes.find((s) => s.name === 'Grok Build')!
  expect(cursorScene.id).toBe('scene-legacy-cursor') // id preserved
  expect(cursorScene.pages[0].grid_config).toEqual({ rows: 2, cols: 4 })
  const actionTypes = cursorScene.pages[0].buttons.map((b) => b.action?.type)
  expect(actionTypes).toContain('cursor_new_chat')
  expect(actionTypes).not.toContain('cursor_composer')
})

test('setProfile leaves a customised Cursor scene alone', () => {
  setActivePinia(createPinia())
  const store = useDashboardStore()
  const profile = makeProfile()
  const customised = legacyCursorScene()
  // One extra/renamed button is enough to mark it as no longer untouched.
  customised.pages[0].buttons[0] = {
    ...customised.pages[0].buttons[0],
    action: { type: 'url', config: { url: 'https://example.com' } }
  }
  profile.scenes = [...profile.scenes, customised as any]

  store.setProfile(profile)

  const cursorScene = store.currentProfile!.scenes.find((s) => s.name === 'Grok Build')!
  const actionTypes = cursorScene.pages[0].buttons.map((b) => b.action?.type)
  expect(actionTypes).toContain('url')
  expect(actionTypes).not.toContain('cursor_new_chat')
})

// DL-100: profiles that predate the marker carry a legacy 'Home' scene (the
// pre-rename factory default) and/or a template-gallery 'Claude' scene —
// both pruned once, only when byte-identical to their legacy origin.
function legacyHomeScene() {
  const actions = [
    'volume_up', 'volume_down', 'volume_mute',
    'media_play_pause', 'media_previous', 'media_next', 'media_stop'
  ]
  return {
    id: 'scene-legacy-home',
    name: 'Home',
    pages: [{
      id: 'page-legacy-home',
      name: 'Page 1',
      grid_config: { rows: 3, cols: 5 },
      buttons: actions.map((action, index) => ({
        id: `btn-h${index}`,
        label: action,
        icon_type: 'fontawesome' as const,
        enabled: true,
        position: { row: 0, col: index },
        action: { type: 'cross_platform', config: { action } }
      }))
    }]
  }
}

function legacyClaudeScene() {
  const labels = ['New Chat', 'Open Claude', 'Projects', 'Upload File', 'Copy Last', 'Console', 'Docs']
  return {
    id: 'scene-legacy-claude',
    name: 'Claude',
    appId: 'claude',
    pages: [{
      id: 'page-legacy-claude',
      name: 'Page 1',
      grid_config: { rows: 4, cols: 5 },
      buttons: labels.map((label, index) => ({
        id: `btn-c${index}`,
        label,
        icon_type: 'fontawesome' as const,
        enabled: true,
        position: { row: 0, col: index },
        action: { type: 'url', config: { url: 'https://claude.ai' } }
      }))
    }]
  }
}

test('first load prunes untouched legacy Home and Claude scenes', () => {
  setActivePinia(createPinia())
  const store = useDashboardStore()
  const profile = makeProfile()
  profile.scenes = [legacyHomeScene() as any, ...profile.scenes, legacyClaudeScene() as any]

  store.setProfile(profile)

  const names = store.currentProfile!.scenes.map((s) => s.name)
  expect(names).not.toContain('Home')
  expect(names).not.toContain('Claude')
  expect(names).toEqual(['Custom Scene', 'Media', 'Claude Code'])
})

test('a customised Home scene survives the legacy prune', () => {
  setActivePinia(createPinia())
  const store = useDashboardStore()
  const profile = makeProfile()
  const customised = legacyHomeScene()
  customised.pages[0].buttons[0] = {
    ...customised.pages[0].buttons[0],
    action: { type: 'url', config: { url: 'https://example.com' } }
  }
  profile.scenes = [customised as any, ...profile.scenes]

  store.setProfile(profile)

  expect(store.currentProfile!.scenes.some((s) => s.id === 'scene-legacy-home')).toBe(true)
})

test('the prune never runs on a profile that already carries the marker', () => {
  setActivePinia(createPinia())
  const store = useDashboardStore()
  const profile = makeProfile()
  // Marker present = profile already ran the seed pass — a Claude scene
  // added afterwards (e.g. from the template gallery) must be kept.
  profile.factorySeedsApplied = ['claude-code']
  profile.scenes = [...profile.scenes, legacyClaudeScene() as any]

  store.setProfile(profile)

  expect(store.currentProfile!.scenes.some((s) => s.id === 'scene-legacy-claude')).toBe(true)
})

test('adding an app template enables switching, and the newest copy owns the link', async () => {
  const { setAutoSceneSwitching, useAutoSceneSwitching, setAppIntegrations, useAppIntegrations } =
    await import('@/composables/useAppIntegrations')
  setActivePinia(createPinia())
  const store = useDashboardStore()
  store.setProfile(makeProfile())
  setAutoSceneSwitching(false)
  setAppIntegrations([])
  store.addScene()
  expect(useAutoSceneSwitching().value).toBe(false)
  const template = { ...makeProfile().scenes[0], appId: 'codex', name: 'Codex' }
  store.addScene({ ...template, id: 'first' })
  store.addScene({ ...template, id: 'second' })
  expect(useAutoSceneSwitching().value).toBe(true)
  expect(useAppIntegrations().value).toEqual([
    expect.objectContaining({ enabled: true, sceneId: 'second', appExe: 'codex' }),
  ])
  setAppIntegrations([])
  setAutoSceneSwitching(false)
})
