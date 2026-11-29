// Just enough of React's hooks to run a React Bits background unchanged (DL-169).
//
// The upstream components are one function that sets up WebGL inside
// useEffect and returns a <div><canvas/></div>. The Vue wrapper renders that
// markup itself and calls the function here; its JSX return is dropped.
// State setters re-run the function and any effect whose deps changed, so
// NeonGlyphs' context-restore (setGeneration) still rebuilds the renderer.

let active = null

function sameDeps(a, b) {
  return !!a && !!b && a.length === b.length && a.every((v, i) => Object.is(v, b[i]))
}

function slot(init) {
  const k = active.index++
  if (!(k in active.slots)) active.slots[k] = init()
  return active.slots[k]
}

export const useRef = initial => slot(() => ({ current: initial }))

export function useState(initial) {
  const host = active
  const s = slot(() => ({ value: typeof initial === 'function' ? initial() : initial }))
  const set = next => {
    const value = typeof next === 'function' ? next(s.value) : next
    if (Object.is(value, s.value)) return
    s.value = value
    host.schedule()
  }
  return [s.value, set]
}

export function useMemo(factory, deps) {
  const s = slot(() => ({}))
  if (!('value' in s) || !sameDeps(s.deps, deps)) {
    s.value = factory()
    s.deps = deps
  }
  return s.value
}

export const useCallback = (fn, deps) => useMemo(() => fn, deps)

export function useEffect(effect, deps) {
  const s = slot(() => ({}))
  active.queue.push({ s, effect, deps })
}

/** The elements the Vue wrapper rendered, for the upstream refs. */
export const hostElements = () => active.elements

/**
 * Run `component(props)` as React would on mount, and on every state change
 * until the returned unmount function is called.
 */
export function mountReactComponent(component, props, elements) {
  const host = { slots: [], index: 0, queue: [], elements, dead: false, pending: false }
  const render = () => {
    host.pending = false
    if (host.dead) return
    host.index = 0
    host.queue = []
    active = host
    try {
      component(props)
    } finally {
      active = null
    }
    for (const { s, effect, deps } of host.queue) {
      if (deps && sameDeps(s.deps, deps)) continue
      s.cleanup?.()
      s.deps = deps
      const cleanup = effect()
      s.cleanup = typeof cleanup === 'function' ? cleanup : undefined
    }
  }
  host.schedule = () => {
    if (host.pending || host.dead) return
    host.pending = true
    queueMicrotask(render)
  }
  render()
  return () => {
    host.dead = true
    for (const s of host.slots) s?.cleanup?.()
  }
}
