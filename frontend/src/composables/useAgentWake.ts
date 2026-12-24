import { watch } from 'vue'
import { agentStates } from '@/services/agentState'

/** Full snapshots arrive from both live hooks and periodic refreshes. A
 * delayed refresh can temporarily remove a source or replay an older event. */
export function useAgentWake(wake: () => void) {
  const seen = new Map<string, { ts: number; key: string }>()
  let primed = false
  watch(() => Object.values(agentStates).map(e => ({
    source: e.source,
    ts: e.ts,
    key: JSON.stringify([e.state, e.prompted, e.message, e.prompt, e.reply]),
    relevant: e.state !== 'ready' || e.prompted || !!e.reply,
  })), entries => {
    let fresh = false
    for (const entry of entries) {
      const previous = seen.get(entry.source)
      if (previous && (previous.ts > entry.ts ||
          (previous.ts === entry.ts && previous.key === entry.key))) continue
      seen.set(entry.source, entry)
      if (entry.relevant) fresh = true
    }
    if (primed && fresh) wake()
    primed = true
  }, { immediate: true })
}
