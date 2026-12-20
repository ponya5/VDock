import { useDeviceClass } from '@/composables/useDeviceClass'

// Use the hardware classification, so rotating the phone or resizing a
// desktop window doesn't unlock or hide the configuration screens.
export function canOpenSettings(): boolean {
  const { deviceClass } = useDeviceClass()
  if (deviceClass.value === 'desktop') return true
  // Tall phones can cross the short touch panel's 960px long-edge cutoff.
  return deviceClass.value === 'panel' && !/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)
}
