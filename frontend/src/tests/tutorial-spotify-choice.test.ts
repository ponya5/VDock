import { beforeEach, describe, expect, it, vi } from 'vitest'

// DL-170: the tour's Spotify question decides which scene auto-switching shows.

const profile = vi.hoisted(() => ({ scenes: [] as any[] }))

vi.mock('@/stores/dashboard', () => ({
  useDashboardStore: () => ({ currentProfile: profile, addScene: (s: any) => profile.scenes.push(s) }),
}))
vi.mock('@/api/appProfiles', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/appProfiles')>()),
  fetchAppProfiles: vi.fn().mockResolvedValue([]),
}))

import { useTutorial, TUTORIAL_STEPS } from '@/services/tutorial'
import { linkAppScene } from '@/composables/useAppShortcutScenes'
import { useAppIntegrations, setAppIntegrations, useAutoSceneSwitching, setAutoSceneSwitching } from '@/composables/useAppIntegrations'

const APPS_STEP = TUTORIAL_STEPS.findIndex(s => s.kind === 'apps')
const flush = () => new Promise(r => setTimeout(r, 0))
const spotifyLinks = () => useAppIntegrations().value.filter(i => /spotify/i.test(i.appExe)).map(i => i.sceneId)

async function answer(choice: 'media' | 'own') {
  const tour = useTutorial()
  tour.state.stepIndex = APPS_STEP
  tour.state.picked = ['spotify']
  tour.state.sceneChoice = { spotify: choice }
  tour.next()
  await flush()
}

beforeEach(() => {
  profile.scenes = [{ id: 'media', name: 'Media', isDefault: true, pages: [] }]
  setAppIntegrations([])
  setAutoSceneSwitching(false)
})

describe('linkAppScene', () => {
  it('updates every spelling of the app and turns auto-switching on', () => {
    setAppIntegrations([
      { appExe: 'Spotify.app', appName: 'Spotify', enabled: false, sceneId: '', autoCreateScene: false },
      { appExe: 'spotify', appName: 'Spotify', enabled: true, sceneId: 'old', autoCreateScene: false },
      { appExe: 'cursor', appName: 'Cursor', enabled: true, sceneId: 'c', autoCreateScene: false },
    ])
    linkAppScene('spotify', 'Spotify', 'media')
    expect(useAppIntegrations().value.map(i => [i.appExe, i.sceneId, i.enabled])).toEqual([
      ['Spotify.app', 'media', true], ['spotify', 'media', true], ['cursor', 'c', true],
    ])
    expect(useAutoSceneSwitching().value).toBe(true)
  })

  it('adds a link when the app has none', () => {
    linkAppScene('spotify', 'Spotify', 'media')
    expect(spotifyLinks()).toEqual(['media'])
  })
})

describe('tutorial Spotify question', () => {
  it('Media: no new scene, Spotify switches to the Media scene', async () => {
    await answer('media')
    expect(profile.scenes).toHaveLength(1)
    expect(spotifyLinks()).toEqual(['media'])
    expect(useAutoSceneSwitching().value).toBe(true)
  })

  it('Spotify: makes a Spotify scene and switches to it, even when Spotify was linked to Media', async () => {
    setAppIntegrations([{ appExe: 'spotify', appName: 'Spotify', enabled: true, sceneId: 'media', autoCreateScene: false }])
    await answer('own')
    const own = profile.scenes.find(s => s.triggeredByApp === 'spotify')
    expect(own).toBeTruthy()
    expect(spotifyLinks()).toEqual([own.id])
    expect(useAutoSceneSwitching().value).toBe(true)
  })

  it('Spotify again: reuses the existing Spotify scene', async () => {
    profile.scenes.push({ id: 'sp', name: 'Spotify', triggeredByApp: 'Spotify.app', pages: [] })
    await answer('own')
    expect(profile.scenes).toHaveLength(2)
    expect(spotifyLinks()).toEqual(['sp'])
  })
})
