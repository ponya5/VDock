import type { Button, IconLoop } from '@/types'

export const iconMotions = [
  ['none', 'Still', 'No icon movement', 'star'],
  ['bob', 'Float', 'Drift up and down', 'feather'],
  ['pulse', 'Pulse', 'Breathe in and out', 'circle-dot'],
  ['halo', 'Halo', 'Bloom with light', 'sun'],
  ['orbit', 'Orbit', 'Trace a small circle', 'satellite'],
  ['swing', 'Swing', 'Sway from the top', 'bell'],
  ['spin', 'Spin', 'Turn a full circle', 'fan'],
  ['flip', 'Flip', 'Turn over in 3D', 'bolt'],
  ['tilt', 'Tilt', 'Rock in perspective', 'paper-plane'],
  ['squash', 'Squash', 'Compress and spring back', 'cube'],
  ['jump', 'Jump', 'Hop and settle', 'basketball'],
  ['beat', 'Heartbeat', 'Pulse twice and rest', 'heart'],
] as const satisfies ReadonlyArray<readonly [IconLoop | 'none', string, string, string]>

export function iconMotionName(id: string) {
  return iconMotions.find(([value]) => value === id)?.[1] ?? id
}

// Preserve artwork and sizing when upgrading a legacy key to the icon layer.
export function setIconMotion(button: Button, id: string) {
  const current = button.layers?.icon
  if (id === 'none') {
    if (current) delete current.loop
    return
  }
  const loop = iconMotions.find(([value]) => value === id)?.[0]
  if (!loop || loop === 'none') return
  if (current) current.loop = loop
  else if (button.icon) {
    button.layers ??= {}
    button.layers.icon = {
      type: button.icon_type ?? (Array.isArray(button.icon) ? 'fontawesome' : 'custom'),
      value: button.icon, size: button.style?.iconSize, loop
    }
  }
}
