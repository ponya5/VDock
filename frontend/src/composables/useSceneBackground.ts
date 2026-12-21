import { computed, shallowRef } from 'vue'
import { BACKGROUNDS } from '@/data/backgrounds'
import { useDevicePrefs } from '@/services/devicePrefs'
import { useDashboardStore } from '@/stores/dashboard'
import { useSettingsStore } from '@/stores/settings'
import { useDeviceClass } from './useDeviceClass'

const preview = shallowRef<{ key: string; preset: string }>()
const known = new Set(BACKGROUNDS.map(b => b.id))

// The app backdrop, animation host and deck must follow the same draft.
// Key by both IDs so importing a second profile cannot change the first.
export function useSceneBackground() {
  const dashboard = useDashboardStore()
  const settings = useSettingsStore()
  const prefs = useDevicePrefs()
  const { deviceClass, isCompactTouch } = useDeviceClass()
  const key = computed(() => JSON.stringify([dashboard.currentProfile?.id, dashboard.currentScene?.id]))
  const saved = computed(() => {
    const id = prefs.sceneBackgrounds?.[key.value]
    return id && known.has(id) ? id : ''
  })
  const preset = computed(() => {
    if (!isCompactTouch.value && deviceClass.value !== 'tablet') return ''
    return preview.value?.key === key.value ? preview.value.preset : saved.value
  })
  const background = computed(() => preset.value || dashboard.currentScene?.background?.preset || settings.background)
  function apply(id: string) {
    if (known.has(id)) (prefs.sceneBackgrounds ??= {})[key.value] = id
    else if (prefs.sceneBackgrounds) delete prefs.sceneBackgrounds[key.value]
  }
  return { key, saved, preset, background, preview, apply }
}
