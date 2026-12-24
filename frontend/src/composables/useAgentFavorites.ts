import { computed, ref, watch, type Ref } from 'vue'
import type { Button } from '@/types'

interface Preferences {
  ids?: string[]
  active?: boolean
  uses: Record<string, number>
}

function read(key: string): Preferences {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? '{}')
    return {
      ids: Array.isArray(value.ids) ? [...new Set(value.ids.filter((id: unknown): id is string => typeof id === 'string') as string[])] : undefined,
      active: typeof value.active === 'boolean' ? value.active : undefined,
      uses: Object.fromEntries(Object.entries(value.uses ?? {}).filter((e): e is [string, number] =>
        typeof e[1] === 'number' && Number.isSafeInteger(e[1]) && e[1] > 0)),
    }
  } catch { return { uses: {} } }
}

// Prefer launch and routine work over approval decisions and mode changes.
function priority(button: Button) {
  const action = button.action
  const raw = (action?.config as { command?: unknown })?.command
  const command = typeof raw === 'string' ? raw.trim() : ''
  if (action?.type === 'claude_continue' || (action?.type === 'command' && command === 'codex')) return 0
  if (action?.type === 'command' && command === 'codex resume') return 1
  if (['codex_prompt', 'codex_submit', 'codex_interrupt', 'codex_compact'].includes(action?.type ?? '')) return 2
  if (['url', 'claude_open', 'codex_approve', 'codex_deny'].includes(action?.type ?? '')) return 4
  return 3
}

/** Device-local references only. The actual action always comes from the current scene. */
export function useAgentFavorites<T extends { button: Button }>(sceneId: Ref<string | undefined>, items: Ref<T[]>) {
  const key = computed(() => 'vdock.agentFavorites.' + sceneId.value)
  const prefs = ref(read(key.value))
  watch(key, k => { prefs.value = read(k) }, { flush: 'sync' })
  const defaults = computed(() => [...items.value].sort((a, b) => priority(a.button) - priority(b.button))
    .slice(0, 6).map(item => item.button.id))
  const byId = computed(() => new Map(items.value.map(item => [item.button.id, item])))
  const ids = computed(() => {
    const valid = prefs.value.ids?.filter(id => byId.value.has(id))
    return valid?.length ? valid : defaults.value
  })
  const active = computed(() => prefs.value.active ?? (items.value.length > 6))
  const favorites = computed(() => ids.value.map(id => byId.value.get(id)!))
  const count = (id: string) => Object.hasOwn(prefs.value.uses, id) ? prefs.value.uses[id] : 0
  const mostUsed = computed(() => [...new Set([...defaults.value, ...byId.value.keys()])]
    .sort((a, b) => count(b) - count(a)).slice(0, 6))
  function save(patch: Partial<Preferences>) {
    prefs.value = { ...prefs.value, ...patch }
    try { localStorage.setItem(key.value, JSON.stringify(prefs.value)) } catch { /* private browsing */ }
  }
  function record(id: string) {
    if (byId.value.has(id)) save({ uses: { ...prefs.value.uses, [id]: count(id) + 1 } })
  }
  return { active, favorites, ids, defaults, mostUsed, count, save, record }
}
