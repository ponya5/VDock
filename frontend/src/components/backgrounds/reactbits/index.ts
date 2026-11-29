// Vue components for React Bits backgrounds kept as upstream code (DL-169).
import { defineComponent, h, onMounted, onUnmounted, ref } from 'vue'
import { mountReactComponent } from './hooks.js'
import { GridScan as GridScanUpstream } from './GridScan.js'
import NeonGlyphsUpstream from './NeonGlyphs.js'
import GradientASCIIUpstream from './GradientASCII.js'

const FILL = 'position:relative;width:100%;height:100%;overflow:hidden'
const CANVAS = 'position:absolute;inset:0;display:block;width:100%;height:100%'

function reactBitsBackground(name: string, upstream: (props: object) => unknown) {
  return defineComponent({
    name,
    props: { onError: { type: Function, default: undefined } },
    setup(props) {
      const container = ref<HTMLDivElement | null>(null)
      const canvas = ref<HTMLCanvasElement | null>(null)
      let unmount: (() => void) | null = null
      onMounted(() => {
        unmount = mountReactComponent(upstream, {}, { container: container.value, canvas: canvas.value })
        // Upstream bails out silently without WebGL2; let the host show its fallback.
        if (!canvas.value?.getContext('webgl2')) props.onError?.(new Error(`${name}: WebGL2 unavailable`))
      })
      onUnmounted(() => {
        unmount?.()
        unmount = null
      })
      return () => h('div', { ref: container, style: FILL, 'aria-hidden': 'true' },
        [h('canvas', { ref: canvas, style: CANVAS })])
    },
  })
}

export const GridScan = reactBitsBackground('GridScan', GridScanUpstream)
export const NeonGlyphs = reactBitsBackground('NeonGlyphs', NeonGlyphsUpstream)
export const GradientASCII = reactBitsBackground('GradientASCII', GradientASCIIUpstream)
