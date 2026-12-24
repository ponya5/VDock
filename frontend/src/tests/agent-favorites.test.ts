import { beforeEach, expect, it } from 'vitest'
import { ref } from 'vue'
import { useAgentFavorites } from '@/composables/useAgentFavorites'
import type { Button } from '@/types'

function setup() {
  const scene = ref('one')
  const items = ref(['codex_deny', 'codex_submit', 'codex_prompt', 'codex_interrupt', 'codex_compact', 'url', 'start', 'resume']
    .map(id => ({ button: { id, action: id === 'start' || id === 'resume'
      ? { type: 'command', config: { command: id === 'start' ? 'codex' : 'codex resume' } }
      : { type: id } } as Button })))
  return { scene, items, ...useAgentFavorites(scene, items) }
}

beforeEach(() => localStorage.clear())

it('offers six stable defaults and only applies usage sorting on request', () => {
  const f = setup()
  expect(f.active.value).toBe(true)
  expect(f.ids.value).toEqual(['start', 'resume', 'codex_submit', 'codex_prompt', 'codex_interrupt', 'codex_compact'])
  f.record('url')
  f.record('url')
  expect(f.ids.value).not.toContain('url')
  expect(f.mostUsed.value[0]).toBe('url')
  f.save({ ids: f.mostUsed.value })
  expect(setup().ids.value[0]).toBe('url')
})

it('remembers edits per scene, skips deleted buttons and recovers from empty selections', () => {
  const f = setup()
  f.save({ ids: ['resume', 'url'], active: false })
  f.scene.value = 'two'
  expect(f.active.value).toBe(true)
  f.save({ ids: ['start'] })
  f.scene.value = 'one'
  expect(f.ids.value).toEqual(['resume', 'url'])
  expect(f.active.value).toBe(false)
  f.items.value = f.items.value.filter(item => item.button.id !== 'resume')
  expect(f.ids.value).toEqual(['url'])
  f.items.value = f.items.value.filter(item => item.button.id !== 'url')
  expect(f.ids.value).toEqual(f.defaults.value)
})
