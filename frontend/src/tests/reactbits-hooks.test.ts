import { describe, expect, it } from 'vitest'
import { mountReactComponent, useEffect, useRef, useState, hostElements } from '@/components/backgrounds/reactbits/hooks.js'

describe('React Bits hook shim (DL-169)', () => {
  it('runs effects once, re-runs only changed deps on setState, cleans up on unmount', async () => {
    const log: string[] = []
    let bump: (fn: (n: number) => number) => void = () => {}
    const host = { container: 'div', canvas: 'canvas' }
    let seenRef: unknown = null
    function Upstream() {
      const ref = useRef(hostElements().canvas)
      seenRef = ref.current
      const [generation, setGeneration] = useState(0)
      bump = setGeneration
      useEffect(() => { log.push('mount'); return () => log.push('unmount') }, [])
      useEffect(() => { log.push(`gl${generation}`); return () => log.push(`lose${generation}`) }, [generation])
      return null
    }
    const stop = mountReactComponent(Upstream, {}, host)
    expect(seenRef).toBe('canvas')
    expect(log).toEqual(['mount', 'gl0'])
    bump(n => n + 1)
    await Promise.resolve()
    expect(log).toEqual(['mount', 'gl0', 'lose0', 'gl1'])
    stop()
    expect(log.slice(4)).toEqual(['unmount', 'lose1'])
    bump(n => n + 1)
    await Promise.resolve()
    expect(log).toHaveLength(6)
  })
})
