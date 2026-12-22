/**
 * Agent alert chime: a short two-note WebAudio chime plus a phone vibration
 * when an agent needs you, opted into under Settings -> Notifications.
 *
 * Fires on the same moments as the "needs permission" and "goes idle" agent
 * toasts (a transition into `permission`, or `working` -> `ready`), but on its
 * own switch so sound can be on without toasts and the other way round.
 * Driven from the agent-toast watcher, so it shares its "ignore the first
 * snapshot after load" guard.
 *
 * Browsers only allow audio and vibration after the user has touched the page
 * once, and iPhone Safari has no vibration at all. Both are best-effort and
 * never throw.
 */
import { vibrate } from '@/utils/haptics'

export type ChimeKind = 'permission' | 'idle'

/** Which chime (if any) a state transition earns. Pure, for tests. */
export function chimeForChange(prev: string | undefined, next: string): ChimeKind | null {
  if (prev === undefined || prev === next) return null // first sighting or no change
  if (next === 'permission') return 'permission'
  if (next === 'ready' && prev === 'working') return 'idle'
  return null
}

// Two rising notes for "finished", a more insistent repeated pair for "needs permission".
const NOTES: Record<ChimeKind, number[]> = {
  idle: [660, 880],
  permission: [880, 660, 880],
}
const VIBRATION: Record<ChimeKind, number[]> = {
  idle: [120],
  permission: [200, 100, 200],
}
const NOTE_SECONDS = 0.14
const GAIN = 0.15

let ctx: AudioContext | null = null

export function playAgentChime(kind: ChimeKind): void {
  vibrate(VIBRATION[kind])
  try {
    if (typeof AudioContext === 'undefined') return
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    const start = ctx.currentTime
    NOTES[kind].forEach((freq, i) => {
      const t = start + i * NOTE_SECONDS
      const osc = ctx!.createOscillator()
      const amp = ctx!.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, t)
      amp.gain.setValueAtTime(GAIN, t)
      amp.gain.exponentialRampToValueAtTime(0.0001, t + NOTE_SECONDS)
      osc.connect(amp).connect(ctx!.destination)
      osc.start(t)
      osc.stop(t + NOTE_SECONDS)
    })
  } catch {
    // No audio device / blocked context: the chime is optional, never fatal.
  }
}
