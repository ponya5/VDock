import type { ComputedRef, InjectionKey } from 'vue'
import type { Button, ButtonAnimation } from '@/types'

export const tileLooks = [
  { id: 'mix', name: 'Studio mix', note: 'Different by action', icon: 'layer-group' },
  { id: 'orbit', name: 'Orbit', note: 'Sonar rings', icon: 'satellite' },
  { id: 'prism', name: 'Prism', note: 'Split light', icon: 'diamond' },
  { id: 'carbon', name: 'Carbon', note: 'Level meter', icon: 'microchip' },
  { id: 'glass', name: 'Glass', note: 'Light sweep', icon: 'square' },
  { id: 'saved', name: 'As saved', note: 'Original keys', icon: 'rotate-left' },
] as const
export type TileLook = typeof tileLooks[number]['id']
export const mobileTileMotion: InjectionKey<ComputedRef<ButtonAnimation | undefined>> = Symbol('mobileTileMotion')
export const mobileTileLook: InjectionKey<ComputedRef<TileLook>> = Symbol('mobileTileLook')

export function tileFinish(look: TileLook, action: Button['action']) {
  if (!action || look === 'saved') return
  if (look !== 'mix') return look
  if (action.type === 'now_playing') return 'fullart'
  if (action.type === 'slider' || action.type === 'toggle' || action.release_action) return 'carbon'
  if (action.type === 'cross_platform') {
    switch (action.config?.action) {
      case 'volume_up': case 'volume_down': return 'orbit'
      case 'volume_mute': return 'carbon'
      case 'media_previous': case 'media_next': return 'glass'
      case 'media_play_stop': return 'prism'
    }
  }
  if (/approve|accept|confirm/.test(action.type)) return 'orbit'
  if (/cancel|stop|interrupt|deny|command/.test(action.type)) return 'carbon'
  return 'prism'
}
