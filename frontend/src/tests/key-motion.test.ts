import { describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { mount } from '@vue/test-utils'
import { styleNewKey } from '@/stores/dashboard'
import { useSettingsStore } from '@/stores/settings'
import { motionForFinish, pressMotion, setPressMotion, keyMotions, familiarMotions } from '@/utils/keyMotion'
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
