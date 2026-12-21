import type { Button, ButtonAnimation, EffectType } from '@/types'

export const keyMotions = [
  ['none', 'Match finish', 'layer-group'],
  ['ripple', 'Ripple', 'bullseye'],
  ['sheen', 'Glint', 'wand-magic-sparkles'],
  ['echo', 'Echo', 'tower-broadcast'],
  ['trace', 'Trace', 'vector-square'],
  ['flare', 'Flare', 'sun'],
  ['curtain', 'Split', 'arrows-left-right'],
  ['quiet', 'Still', 'pause'],
] as const

export const familiarMotions = [
  ['pulse', 'Pulse', 'heart-pulse'], ['shimmer', 'Shimmer', 'star'],
  ['bounce', 'Bounce', 'basketball'], ['rotate', 'Rotate', 'rotate'],
  ['wiggle', 'Wiggle', 'wave-square'], ['float', 'Float', 'feather'],
  ['scale', 'Scale', 'expand'], ['slide', 'Slide', 'arrow-right'],
  ['fade', 'Fade', 'circle-half-stroke'], ['spin', 'Spin', 'spinner'],
  ['tilt', 'Tilt', 'compass'], ['breathe', 'Breathe', 'wind'],
] as const

export function motionName(id: string) {
  return [...keyMotions, ...familiarMotions].find(([key]) => key === id)?.[1] ?? id
}

export function pressMotion(key: Button): ButtonAnimation {
  return key.layers?.behaviour ?? key.style?.animation ?? 'none'
}

// A selected press replaces a preset's higher-priority behaviour layer.
export function setPressMotion(key: Button, id: string) {
  if (key.layers?.behaviour) key.layers = { ...key.layers, behaviour: undefined }
  key.style = { ...key.style, animation: id === 'none' ? undefined : id as ButtonAnimation }
}

export function motionForFinish(id: string, finish?: EffectType): string {
  if (id !== 'none') return id
  switch (finish) {
    case 'glass': case 'gem': case 'sunset': case 'fullart': return 'sheen'
    case 'ocean': case 'glowglass': case 'candy': case 'watermark': return 'flare'
    case 'terminal': case 'folder': return 'scan'
    case 'prism': return 'curtain'
    case 'carbon': return 'meter'
    case 'orbit': return 'ripple'
    default: return 'trace'
  }
}
