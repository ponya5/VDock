import { describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { mount } from '@vue/test-utils'
import { styleNewKey } from '@/stores/dashboard'
import { useSettingsStore } from '@/stores/settings'
import { motionForFinish, pressMotion, setPressMotion, keyMotions, familiarMotions } from '@/utils/keyMotion'
import IconMotionPicker from '@/components/IconMotionPicker.vue'
import { iconMotions, setIconMotion } from '@/utils/iconMotion'
import KeyMotionPicker from '@/components/KeyMotionPicker.vue'
import type { Button } from '@/types'
import LiveKeyPreview from '@/components/LiveKeyPreview.vue'
import { useDevicePrefs } from '@/services/devicePrefs'
import { tileFinish } from '@/utils/tileLook'
import { nextTick } from 'vue'

describe('key motion', () => {
  it('respects preset layers until explicitly overridden and preserves all other layers', () => {
    const key = {
      id: 'volume', label: 'Volume', position: { col: 1, row: 1 }, size: { cols: 3, rows: 1 },
      action: { type: 'slider', config: { target: 'volume' } },
      layers: { behaviour: 'float', icon: { type: 'fontawesome', value: ['fas', 'volume-high'], loop: 'bob' } },
    } as Button
    const before = JSON.stringify(key)
    styleNewKey(key, { buttonDefaultEffect: 'none', buttonDefaultAnimation: 'none' })
    expect(JSON.stringify(key)).toEqual(before)
    const { action, position, size } = key
    styleNewKey(key, { buttonDefaultEffect: 'orbit', buttonDefaultAnimation: 'echo' })
    expect(pressMotion(key)).toBe('echo')
    expect(key.layers?.effect?.type).toBe('orbit')
    setPressMotion(key, 'none')
    expect(motionForFinish(pressMotion(key), key.layers?.effect?.type)).toBe('ripple')
    expect(key.layers?.icon?.loop).toBe('bob')
    expect(key).toMatchObject({ action, position, size })
  })

  it('previews every selection locally and respects the animation switch', async () => {
    setActivePinia(createPinia())
    const wrapper = mount(KeyMotionPicker, { props: { modelValue: 'none', finish: 'glass' } })
    await wrapper.get('.more-motion').trigger('click')
    const choices = wrapper.findAll('.motion-choice')
    const catalog = [...keyMotions, ...familiarMotions]
    expect(choices.length).toBe(catalog.length)
    for (const [index, choice] of choices.entries()) {
      await choice.trigger('click')
      expect(wrapper.emitted('update:modelValue')?.[index]).toEqual([catalog[index][0]])
      expect(choice.get('.key-feedback').attributes('data-motion')).toBe(motionForFinish(catalog[index][0], 'glass'))
    }
    useSettingsStore().animationsEnabled = false
    await choices[0].trigger('click')
    expect(wrapper.find('.key-feedback').exists()).toBe(false)
    useSettingsStore().animationsEnabled = true
    wrapper.unmount()
  })
})


describe('press preview before applying', () => {
  it('replays the same choice and combines the draft with the selected motion without running the source action', async () => {
    setActivePinia(createPinia())
    const key = {
      id: 'test', action: { type: 'slider', config: { target: 'volume' } },
      label: 'Level', shape: 'rounded', enabled: true, icon_type: 'fontawesome', icon: ['fas', 'star'],
      position: { row: 3, col: 2 }, size: { rows: 2, cols: 2 },
      layers: { effect: { type: 'prism', tint: 'brand' } }
    } as Button
    useSettingsStore().animationsEnabled = true
    const original = JSON.stringify(key)
    const before = JSON.stringify(useDevicePrefs())
    const view = mount(LiveKeyPreview, { props: { button: key, replay: 0 }, global: { stubs: { FontAwesomeIcon: true } } })
    await view.setProps({ replay: 1 })
    await nextTick()
    expect(view.get('.deck-button').classes()).toContain('deck-button-prism')
    expect(view.find('.slider-face').exists()).toBe(false)
    expect(view.get('.key-feedback').attributes('data-motion')).toBe('curtain')
    const draft = { ...key, style: { animation: 'echo' as const } }
    await view.setProps({ button: draft, replay: 2 })
    await nextTick()
    const first = view.get('.key-feedback')
    expect(first.attributes('data-motion')).toBe('echo')
    await view.get('.replay-hit').trigger('click')
    expect(view.get('.key-feedback').element).not.toBe(first.element)
    expect(JSON.stringify(key)).toBe(original)
    expect(JSON.stringify(useDevicePrefs())).toBe(before)
    view.unmount()
  })

  it('maps the same grid to different responses while preserving the saved option', () => {
    const responses = ['volume_up','media_play_stop','volume_mute','media_next'].map(action => {
      const item = { type: 'cross_platform' as const, config: { action } }
      expect(tileFinish('saved', item)).toBeUndefined()
      return motionForFinish('none', tileFinish('mix', item))
    })
    expect(responses).toEqual(['ripple','curtain','meter','sheen'])
  })
})

describe('per-button highlight', () => {
  it('previews color and mode independently from the saved button, finish and press', async () => {
    const { default: KeyHighlightPicker } = await import('@/components/KeyHighlightPicker.vue')
    setActivePinia(createPinia())
    const settings = useSettingsStore()
    settings.animationsEnabled = true
    const original = { mode: 'steady' as const, color: '#abcdef' }
    const picker = mount(KeyHighlightPicker, { props: { modelValue: original } })
    await picker.get('[data-option=comet]').trigger('click')
    const next = { ...original, mode: 'comet' as const }
    expect(picker.emitted('update:modelValue')?.[0]).toEqual([next])
    await picker.setProps({ modelValue: next })
    await picker.get('[title=Amber]').trigger('click')
    expect(picker.emitted('update:modelValue')?.[1]).toEqual([{ mode: 'comet', color: '#ffc369' }])
    expect(picker.get('.key-highlight').classes()).toContain('animated')
    settings.animationsEnabled = false
    await nextTick()
    expect(picker.get('.key-highlight').classes()).not.toContain('animated')
    await picker.get('[data-option=off]').trigger('click')
    expect(picker.emitted('update:modelValue')?.[2]).toEqual([undefined])
    expect(original).toEqual({ mode: 'steady', color: '#abcdef' })
    settings.animationsEnabled = true
    picker.unmount()
  })
})

describe('idle icon motion', () => {
  it('offers all loops as draft choices and respects the master animation switch', async () => {
    setActivePinia(createPinia())
    const settings = useSettingsStore()
    const saved = settings.buttonDefaultIconLoop
    settings.animationsEnabled = true
    const picker = mount(IconMotionPicker, { props: { modelValue: 'none' },
      global: { stubs: { FontAwesomeIcon: true } } })
    for (const [index, [id, label]] of iconMotions.entries()) {
      const tile = picker.get(`[data-loop="${id}"]`)
      expect(tile.text()).toBe(label)
      await tile.trigger('click')
      expect(picker.emitted('update:modelValue')?.[index]).toEqual([id])
      await picker.setProps({ modelValue: id })
      expect(tile.attributes('aria-pressed')).toBe('true')
      expect(tile.find('.loop-' + id).exists()).toBe(id !== 'none')
    }
    settings.animationsEnabled = false
    await nextTick()
    expect(picker.find('[class*="loop-"]').exists()).toBe(false)
    expect(settings.buttonDefaultIconLoop).toBe(saved)
    picker.unmount()
  })

  it('carries the default onto new keys and preserves artwork when changing or clearing motion', () => {
    const key = { icon: 'sample.svg', icon_type: 'custom', style: { iconSize: 41 }, layers: { behaviour: 'echo' } } as Button
    styleNewKey(key, { buttonDefaultAnimation: 'none', buttonDefaultEffect: 'none', buttonDefaultIconLoop: 'orbit' })
    expect(key.layers?.icon).toEqual({ type: 'custom', value: 'sample.svg', size: 41, loop: 'orbit' })
    setIconMotion(key, 'beat')
    expect(key.layers?.icon?.loop).toBe('beat')
    setIconMotion(key, 'none')
    expect(key.layers).toEqual({ behaviour: 'echo', icon: { type: 'custom', value: 'sample.svg', size: 41 } })
    const empty = {} as Button
    setIconMotion(empty, 'tilt')
    expect(empty.layers).toBeUndefined()
  })
})
