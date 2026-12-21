import { exeKey } from '@/utils/appExe'
// Reactive mirror of the `appIntegrations` localStorage blob.
//
// Settings owns the list (which running app maps to which scene), but the
// dashboard render path also reads it — to give scenes assigned to an app a
// default background. A shared module ref keeps every reader consistent, and
// the `storage` listener picks up edits made in a separate settings window.

import { ref, type Ref } from 'vue'
import type { AppIntegration } from '@/types'

const STORAGE_KEY = 'appIntegrations'

function load(): AppIntegration[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored ? JSON.parse(stored) : []
  } catch {
    return []
  }
}

const appIntegrations: Ref<AppIntegration[]> = ref(load())

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      appIntegrations.value = load()
    }
  })
}

/** The live app-integration list. Mutate it, then call `setAppIntegrations`. */
export function useAppIntegrations(): Ref<AppIntegration[]> {
  return appIntegrations
}

/** Persist and publish a new integration list. */
export function setAppIntegrations(list: AppIntegration[]): void {
  appIntegrations.value = list
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
}

/** Re-read from localStorage (e.g. after an out-of-band write). */
export function reloadAppIntegrations(): void {
  appIntegrations.value = load()
}


// Auto scene switching on/off. Same story as the list: kept in localStorage for
// fast boot, mirrored into the server-side user settings (see stores/settings.ts)
// so every VDock window (Electron panel, browser, phone) shares one config.
const AUTO_SWITCH_KEY = 'autoSceneSwitching'
const autoSceneSwitching: Ref<boolean> = ref(
  typeof localStorage !== 'undefined' && localStorage.getItem(AUTO_SWITCH_KEY) === 'true'
)

export function useAutoSceneSwitching(): Ref<boolean> {
  return autoSceneSwitching
}

export function setAutoSceneSwitching(value: boolean): void {
  autoSceneSwitching.value = value
  localStorage.setItem(AUTO_SWITCH_KEY, String(value))
}

/**
 * Point every integration for this app (any exe spelling: 'Spotify.app',
 * 'spotify') at `sceneId`, adding one when there is none, and turn auto scene
 * switching on: the caller just asked for the app to switch scenes (DL-170).
 */
export function linkAppScene(appExe: string, appName: string, sceneId: string): void {
  const key = exeKey(appExe)
  let found = false
  const next = useAppIntegrations().value.map(i => {
    if (exeKey(i.appExe) !== key) return i
    found = true
    return { ...i, sceneId, enabled: true }
  })
  if (!found) next.push({ appExe, appName, enabled: true, sceneId, autoCreateScene: false })
  setAppIntegrations(next)
  if (sceneId) setAutoSceneSwitching(true)
}
