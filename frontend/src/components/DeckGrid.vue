<template>
  <div
    class="deck-grid"
    ref="gridRef"
    :class="{ 'pan-columns': panColumns, 'drag-over': isDragOver, 'is-edit-mode': isEditMode, 'wiggle-buttons': isEditMode && settingsStore.editModeWiggle, 'dragging-active': isDraggingActive, 'compact-cells': compactCells }"
    :style="gridStyle"
    @dragover="handleDragOver"
    @drop="handleDrop"
    @dragenter="handleDragEnter"
    @dragleave="handleDragLeave"
  >
    <DeckButton
      v-for="button in visibleButtons"
      :key="button.id"
      :button="button"
      :is-edit-mode="isEditMode"
      :show-labels="showLabels && !iconOnly"
      :show-tooltips="showTooltips"
      :compact="compact"
      :button-size="effectiveButtonSize"
      :grid-index="button.position.row * deckPage.grid_config.cols + button.position.col"
      :class="cellClasses[`${button.position.row}-${button.position.col}`]"
      :data-button-id="button.id"
      @click="handleButtonClick"
      @press="handleButtonPress"
      @release="handleButtonRelease"
      @edit="handleButtonEdit"
      @copy="handleButtonCopy"
      @delete="handleButtonDelete"
      @double-tap="handleButtonDoubleTap"
      @long-press="handleButtonLongPress"
    />

    <!-- Button placeholders for empty slots - edit mode only -->
    <div
      v-for="placeholder in emptySlots"
      :key="`placeholder-${placeholder.row}-${placeholder.col}`"
      class="button-placeholder"
      :class="[
        {
          'is-edit-mode': isEditMode,
          'is-highlighted': highlightedSlot?.row === placeholder.row && highlightedSlot?.col === placeholder.col
        },
        cellClasses[`${placeholder.row}-${placeholder.col}`]
      ]"
      :style="placeholderStyle"
      :data-button-id="`placeholder-${placeholder.row}-${placeholder.col}`"
      @click="handlePlaceholderClick(placeholder.row, placeholder.col)"
      @dragover="handlePlaceholderDragOver"
      @dragenter="(e) => handlePlaceholderDragEnter(e, placeholder)"
      @dragleave="(e) => handlePlaceholderDragLeave(e, placeholder)"
    >
      <FontAwesomeIcon :icon="['fas', 'plus']" />
    </div>

    <!-- Slider resize chips: a handle pair on the slider's right edge in
         edit mode. Widen grows into the next cell — free space expands,
         an adjacent same-height slider merges (the old seam chip). Narrow
         gives the column back. -->
    <template v-for="edge in sliderEdges" :key="`edge-${edge.id}`">
      <button
        v-if="edge.canExpand"
        class="slider-resize-chip widen"
        :class="{ solo: !edge.canShrink }"
        :style="edgeStyle(edge)"
        type="button"
        :title="edge.expandIsMerge ? 'Merge with the slider next door' : 'Widen into the next free cell'"
        :aria-label="edge.expandIsMerge ? 'Merge sliders' : 'Widen slider'"
        @click.stop="handleSliderExpand(edge.id)"
      >
        <FontAwesomeIcon :icon="edge.expandIsMerge ? ['fas', 'link'] : ['fas', 'plus']" />
      </button>
      <button
        v-if="edge.canShrink"
        class="slider-resize-chip shrink"
        :class="{ solo: !edge.canExpand }"
        :style="edgeStyle(edge)"
        type="button"
        title="Narrow by one column"
        aria-label="Narrow slider"
        @click.stop="handleSliderShrink(edge.id)"
      >
        <FontAwesomeIcon :icon="['fas', 'minus']" />
      </button>
    </template>

    <!-- Now Playing resize chips (DL-165): + / - on the right edge (width) and bottom edge (height). -->
    <template v-for="c in cardEdges" :key="`card-${c.id}`">
      <button class="slider-resize-chip widen" :style="c.rightStyle" type="button" title="Wider" aria-label="Make Now Playing wider"
              @click.stop="emit('cardResize', c.id, 1, 0)"><FontAwesomeIcon :icon="['fas', 'plus']" /></button>
      <button v-if="c.canNarrow" class="slider-resize-chip shrink" :style="c.rightStyle" type="button" title="Narrower" aria-label="Make Now Playing narrower"
              @click.stop="emit('cardResize', c.id, -1, 0)"><FontAwesomeIcon :icon="['fas', 'minus']" /></button>
      <button class="card-resize-chip grow" :style="c.bottomStyle" type="button" title="Taller" aria-label="Make Now Playing taller"
              @click.stop="emit('cardResize', c.id, 0, 1)"><FontAwesomeIcon :icon="['fas', 'plus']" /></button>
      <button v-if="c.canShorten" class="card-resize-chip shorten" :style="c.bottomStyle" type="button" title="Shorter" aria-label="Make Now Playing shorter"
              @click.stop="emit('cardResize', c.id, 0, -1)"><FontAwesomeIcon :icon="['fas', 'minus']" /></button>
    </template>

    <!-- Ambient Deck Overlay -->
    <DeckOverlay
      v-if="dashboardStore.currentScene?.overlay_style && dashboardStore.currentScene.overlay_style !== 'none'"
      :active="true"
      :style="dashboardStore.currentScene.overlay_style"
      :mode="dashboardStore.currentScene.overlay_mode || 'keys'"
      :rows="deckPage.grid_config.rows"
      :cols="deckPage.grid_config.cols"
      :buttons="visibleButtons"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch, onMounted, onUnmounted, nextTick } from 'vue'
import type { Button, Page } from '@/types'
import DeckButton from './DeckButton.vue'
import DeckOverlay from './DeckOverlay.vue'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { useLongPress } from '@/composables/useGestures'
import { useParallax } from '@/composables/useParallax'
import { useGridTransition } from '@/composables/useGridTransition'
import { useDashboardStore } from '@/stores/dashboard'
import { useSettingsStore } from '@/stores/settings'
import { vibrate } from '@/utils/haptics'
import { useMobileViewport } from '@/utils/mobileViewport'
import { useDeviceClass, type DeviceClass } from '@/composables/useDeviceClass'
import { useDevicePrefs } from '@/services/devicePrefs'
import { reflowPage, layoutPortraitPage } from '@/utils/gridReflow'
import { projectPortrait } from '@/utils/portraitLayout'

interface Props {
  page: Page
  isEditMode?: boolean
  buttonSize?: number
  showLabels?: boolean
  showTooltips?: boolean
  compact?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  isEditMode: false,
  buttonSize: 1.0,
  showLabels: true,
  showTooltips: true,
  compact: false
})

const emit = defineEmits<{
  buttonClick: [button: Button]
  buttonPress: [button: Button]
  buttonRelease: [button: Button]
  buttonEdit: [button: Button]
  buttonCopy: [button: Button]
  buttonDelete: [buttonId: string]
  actionDrop: [action: any, position: { row: number; col: number }]
  placeholderClick: [position: { row: number; col: number }]
  buttonMove: [buttonId: string, newPosition: { row: number; col: number }]
  buttonSwap: [sourceId: string, targetId: string]
  sliderExpand: [id: string]
  sliderShrink: [id: string]
  cardResize: [id: string, dCols: number, dRows: number]
  doubleTap: [button: Button]
  exitEditMode: []
}>()

const gridRef = ref<HTMLElement | null>(null)
const dashboardStore = useDashboardStore()
const settingsStore = useSettingsStore()

const renderedPage = ref<Page>({ ...props.page })
const { cellClasses, triggerTransition } = useGridTransition()

// Watch page.id and animate staggered grid transitions
watch(() => props.page.id, async (newVal, oldVal) => {
  if (newVal === oldVal) return

  const scene = dashboardStore.currentScene
  const transitionStyle = scene?.transition_style || 'light-bar'
  const staggerOrder = scene?.stagger_order || 'by-column'
  const rows = props.page.grid_config.rows
  const cols = props.page.grid_config.cols

  await triggerTransition(rows, cols, staggerOrder, transitionStyle, () => {
    renderedPage.value = props.page
  })
})

// Deep watch props.page to sync updates (e.g. edits) when ID doesn't change
watch(() => props.page, (newPage) => {
  if (newPage.id === renderedPage.value.id) {
    renderedPage.value = newPage
  }
}, { deep: true })

const { tiltX, tiltY } = useParallax(gridRef, {
  enabled: computed(() => settingsStore.tiltEffectEnabled)
})

/* Swipe gestures moved up to DashboardView's .main-content listener
   (DL-082): a single source covers the grid, the agent action bar, and
   the mobile agent console — and left/right now means "switch scene",
   not "flip page". */

// DL-057/DL-059: when a resized desktop window's aspect no longer matches
// the grid's, 1fr rows/cols squash cells into slivers below the button's
// minimum. In compact mode cells are square and sized by the LIMITING
// dimension — min of the width- and height-driven cell size — so the whole
// deck always fits, centred, no scrolling (only spills to scroll below a
// hard 36px floor). Phones skip this entirely and stretch-fill the pane.
const hostSize = ref({ w: 0, h: 0 })
let hostObserver: ResizeObserver | undefined

// On a phone the grid always stretch-fills the pane (same 1fr semantics as
// the desktop layout), so a scene sized for a desktop grid renders cells
// that cover the screen instead of small centred squares with dead
// margins. The cellPx/88 icon/label downscale still applies via
// effectiveButtonSize, which is what keeps glyphs legible in small cells —
// squareness never was. Centred square cells remain only for desktop
// windows whose aspect no longer matches the grid.
const { isMobileViewport } = useMobileViewport()

const GRID_PAD = 8
const SMALL_WINDOW_CELL_PX = 120
const GRID_GAP = 8

// DL-147: a phone or tablet held in portrait shows the landscape-authored page
// folded into fewer columns (display only — edit mode and the "as designed"
// device pref keep the authored grid, and every edit/drag path below reads
// `renderedPage`, never this). Tablets keep a larger cell floor.
const REFLOW_MIN_CELL: Partial<Record<DeviceClass, number>> = { phone: 72, tablet: 96 }
const { layoutClass } = useDeviceClass()
const devicePrefs = useDevicePrefs()
const reflow = computed(() => {
  const options = {
    width: hostSize.value.w,
    height: hostSize.value.h,
    minCell: REFLOW_MIN_CELL[layoutClass.value] ?? 0,
    enabled: layoutClass.value in REFLOW_MIN_CELL && !props.isEditMode && devicePrefs.layout === 'fit',
  }
  // DL-167: a hand-authored portrait layout wins over the auto fold.
  if (options.enabled && options.height > options.width && renderedPage.value.portrait_grid) {
    return layoutPortraitPage(projectPortrait(renderedPage.value), options)
  }
  return reflowPage(renderedPage.value, options)
})
const deckPage = computed(() => reflow.value.page)

const cellMetrics = computed(() => {
  const { rows, cols } = deckPage.value.grid_config
  const { w, h } = hostSize.value
  if (!w || !h) return null
  const cellW = w / cols
  const cellH = h / rows
  const fitW = (w - GRID_PAD * 2 - GRID_GAP * (cols - 1)) / cols
  const fitH = reflow.value.scroll === 'y'
    ? reflow.value.cellPx
    : (h - GRID_PAD * 2 - GRID_GAP * (rows - 1)) / rows
  const cellPx = Math.max(36, Math.floor(Math.min(fitW, fitH)))
  const aspect = cellH / cellW
  const compact = !isMobileViewport.value && !reflow.value.reflowed && (aspect > 1.3 || aspect < 0.7)
  // A shrunk desktop window: stretch cells can no longer honour the button's own
  // minimum size, so rows spill out of the pane. Fit mode releases the minimums
  // and scales icons with the cell (effectiveButtonSize) so the whole deck stays visible.
  const small = !isMobileViewport.value && Math.min(fitW, fitH) < SMALL_WINDOW_CELL_PX
  const fit = isMobileViewport.value || compact || reflow.value.reflowed || small
  return { cellW, cellH, cellPx, compact, fit }
})

// A shrunk desktop window: cells too narrow for a readable label ("Vol…") show
// the icon alone. Phones keep their labels (their layout is designed for them).
const ICON_ONLY_BELOW_PX = SMALL_WINDOW_CELL_PX
const iconOnly = computed(() => {
  const m = cellMetrics.value
  return !isMobileViewport.value && !!m && Math.min(m.cellW, m.cellH) < ICON_ONLY_BELOW_PX
})

// Small-cell overrides (min-size release, tighter padding) apply whenever
// the fit pipeline is in play — square compact cells or mobile fill.
const compactCells = computed(() => cellMetrics.value?.fit === true)

// Scale icon/label through the existing buttonSize pipeline so small cells
// stay proportional (<=88px cells shrink; larger cells unaffected).
const effectiveButtonSize = computed(() => {
  const m = cellMetrics.value
  if (!m?.fit) return props.buttonSize
  return Math.min(props.buttonSize, m.cellPx / 88)
})

// Only scroll across an authored grid when even a 48px target cannot fit.
// The dashboard swipe handler already excludes overflowing scroll containers.
const touchFloor = computed(() => Math.max(48, settingsStore.minimumTouchTargetSize || 0))
const panColumns = computed(() => {
  const cols = deckPage.value.grid_config.cols
  const width = hostSize.value.w
  return isMobileViewport.value && width > 0 &&
    width < GRID_PAD * 2 + GRID_GAP * (cols - 1) + cols * touchFloor.value
})

const gridStyle = computed(() => {
  const { rows, cols } = deckPage.value.grid_config
  const m = cellMetrics.value
  const columns = panColumns.value
    ? `repeat(${cols}, minmax(${touchFloor.value}px, 1fr))`
    : `repeat(${cols}, minmax(0, 1fr))`

  if (m?.compact) {
    return {
      display: 'grid',
      gridTemplateRows: `repeat(${rows}, ${m.cellPx}px)`,
      gridTemplateColumns: `repeat(${cols}, ${m.cellPx}px)`,
      gap: `${GRID_GAP}px`,
      alignContent: 'center',
      justifyContent: 'center',
      overflow: 'auto',
      width: '100%',
      height: '100%',
      padding: `${GRID_PAD}px`,
      transform: `rotateX(${tiltX.value}deg) rotateY(${tiltY.value}deg)`,
      transformOrigin: 'center'
    }
  }

  // Reflowed deck with more rows than fit uses fixed-height rows.
  if (reflow.value.scroll === 'y') {
    return {
      display: 'grid',
      gridTemplateRows: `repeat(${rows}, ${reflow.value.cellPx}px)`,
      gridTemplateColumns: columns,
      gap: `${GRID_GAP}px`,
      alignContent: 'start',
      overflowX: panColumns.value ? 'auto' : 'hidden',
      overflowY: 'auto',
      width: '100%',
      height: '100%',
      padding: `${GRID_PAD}px`,
      transform: `rotateX(${tiltX.value}deg) rotateY(${tiltY.value}deg)`,
      transformOrigin: 'center'
    }
  }

  // Mobile fill: desktop-style stretch tracks so the deck covers the whole
  // pane, at the tighter mobile pad/gap.
  if (m?.fit) {
    // Preserve authored cells on short phones. Let dense rows scroll before
    // their labels and press targets become too small to use.
    const minRow = isMobileViewport.value ? 64 : 0
    return {
      display: 'grid',
      gridTemplateRows: `repeat(${rows}, minmax(${minRow}px, 1fr))`,
      gridTemplateColumns: columns,
      gap: `${GRID_GAP}px`,
      overflow: 'auto',
      width: '100%',
      height: '100%',
      padding: `${GRID_PAD}px`,
      transform: `rotateX(${tiltX.value}deg) rotateY(${tiltY.value}deg)`,
      transformOrigin: 'center'
    }
  }

  return {
    display: 'grid',
    gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
    gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
    gap: '12px',
    width: '100%',
    height: '100%',
    padding: '12px',
    // buttonSize scales each button's icon/label internally (see DeckButton) rather
    // than transforming the whole grid — a whole-grid transform doesn't reflow, so
    // at buttonSize > 1 it overflowed the container and got clipped by its
    // `overflow: hidden` ancestor instead of actually growing the buttons.
    transform: `rotateX(${tiltX.value}deg) rotateY(${tiltY.value}deg)`,
    transformOrigin: 'center'
  }
})

const visibleButtons = computed(() => {
  return deckPage.value.buttons.filter(btn => btn.enabled)
})

const emptySlots = computed(() => {
  // A folded portrait deck has no authored empty cells: authored coordinates
  // would auto-place as stray tracks and quick-add at the wrong position.
  if (reflow.value.reflowed) return []
  const { rows, cols } = renderedPage.value.grid_config
  const occupiedPositions = new Set()

  // Mark occupied positions (including multi-cell buttons) - only count enabled buttons
  renderedPage.value.buttons.filter(btn => btn.enabled).forEach(button => {
    const { row, col } = button.position
    const { rows: buttonRows, cols: buttonCols } = button.size

    // Mark all cells occupied by this button
    for (let r = row; r < row + buttonRows; r++) {
      for (let c = col; c < col + buttonCols; c++) {
        occupiedPositions.add(`${r}-${c}`)
      }
    }
  })

  // Generate empty slots
  const slots = []
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (!occupiedPositions.has(`${row}-${col}`)) {
        slots.push({ row, col })
      }
    }
  }

  return slots
})

/**
 * Edit-mode resize affordance for sliders: one handle pair per slider on its
 * right edge. Widen grows into the next column when it's free — or merges
 * when it holds a same-height slider. Narrow gives a column back. Mirrors
 * the store's expandSliderButton legality check.
 */
interface SliderEdge {
  id: string
  row: number
  rows: number
  lastCol: number
  canExpand: boolean
  expandIsMerge: boolean
  canShrink: boolean
}

const sliderEdges = computed<SliderEdge[]>(() => {
  if (!props.isEditMode) return []
  const { cols } = renderedPage.value.grid_config
  const buttons = renderedPage.value.buttons.filter(b => b.enabled)

  const occupantAt = (r: number, c: number, excludeId: string) =>
    buttons.find(b =>
      b.id !== excludeId &&
      b.position.col <= c && c < b.position.col + b.size.cols &&
      b.position.row <= r && r < b.position.row + b.size.rows
    )

  return buttons
    .filter(b => b.action?.type === 'slider')
    .map(btn => {
      const nextCol = btn.position.col + btn.size.cols
      let canExpand = false
      let expandIsMerge = false
      if (nextCol < cols) {
        canExpand = true
        for (let r = btn.position.row; r < btn.position.row + btn.size.rows; r++) {
          const occ = occupantAt(r, nextCol, btn.id)
          if (!occ) continue
          const mergeable =
            occ.action?.type === 'slider' &&
            occ.position.row === btn.position.row &&
            occ.size.rows === btn.size.rows &&
            occ.position.col === nextCol
          if (!mergeable) { canExpand = false; break }
          expandIsMerge = true
        }
      }
      return {
        id: btn.id,
        row: btn.position.row,
        rows: btn.size.rows,
        lastCol: btn.position.col + btn.size.cols - 1,
        canExpand,
        expandIsMerge,
        canShrink: btn.size.cols > 1
      }
    })
})

/** Now Playing cards get width and height chips in edit mode (DL-165). */
const cardEdges = computed(() => {
  if (!props.isEditMode) return []
  return renderedPage.value.buttons
    .filter(b => b.enabled && b.action?.type === 'now_playing')
    .map(b => ({
      id: b.id,
      canNarrow: b.size.cols > 1,
      canShorten: b.size.rows > 1,
      rightStyle: { gridColumn: `${b.position.col + b.size.cols}`, gridRow: `${b.position.row + 1} / span ${b.size.rows}` },
      bottomStyle: { gridColumn: `${b.position.col + 1} / span ${b.size.cols}`, gridRow: `${b.position.row + b.size.rows}` },
    }))
})

function edgeStyle(edge: SliderEdge) {
  return {
    gridColumn: `${edge.lastCol + 1}`,
    gridRow: `${edge.row + 1} / span ${edge.rows}`
  }
}

function handleSliderExpand(id: string) {
  emit('sliderExpand', id)
}

function handleSliderShrink(id: string) {
  emit('sliderShrink', id)
}

const placeholderStyle = computed(() => {
  const { rows, cols } = renderedPage.value.grid_config
  const buttonSize = Math.min(100 / Math.max(rows, cols), 80) // Dynamic sizing

  return {
    fontSize: `${buttonSize * 0.3}px`,
    minHeight: `${buttonSize}px`,
    minWidth: `${buttonSize}px`
  }
})

function handleButtonClick(button: Button) {
  emit('buttonClick', button)
}

function handleButtonPress(button: Button) {
  emit('buttonPress', button)
}

function handleButtonRelease(button: Button) {
  emit('buttonRelease', button)
}

function handleButtonEdit(button: Button) {
  emit('buttonEdit', button)
}

function handleButtonCopy(button: Button) {
  emit('buttonCopy', button)
}

function handleButtonDelete(buttonId: string) {
  emit('buttonDelete', buttonId)
}

function handleButtonDoubleTap(button: Button) {
  emit('doubleTap', button)
}

function handleButtonLongPress(button: Button, pointerType?: string) {
  // Edit-mode only: the touch substitute for HTML5 drag. The view-mode
  // long-press→edit gesture was removed — nothing listens to a 'longPress'
  // emit upward anymore, so the emit itself is gone. A mouse already
  // reorders natively and can never fire the touchmove/touchend this path
  // relies on for cleanup, so starting it for a mouse leaves a frozen
  // clone on the deck.
  if (!props.isEditMode || pointerType === 'mouse') return
  startTouchDrag(button)
}

// ── Touch drag-to-reorder ──────────────────────────────────────────────────

const isDraggingActive = ref(false)
let dragSourceId: string | null = null
let dragGhostEl: HTMLElement | null = null
let dropTargetEl: HTMLElement | null = null

function startTouchDrag(button: Button) {
  if (!gridRef.value) return
  if (dragSourceId === button.id && isDraggingActive.value) return // already dragging this one
  isDraggingActive.value = true
  dragSourceId = button.id
  vibrate(50) // grab haptic — confirms the lift on touch panels

  // Find the source button element
  const sourceEl = gridRef.value.querySelector(`[data-button-id="${button.id}"]`) as HTMLElement | null
  if (!sourceEl) return

  sourceEl.classList.add('dragging-source')

  // Create ghost
  const rect = sourceEl.getBoundingClientRect()
  dragGhostEl = sourceEl.cloneNode(true) as HTMLElement
  dragGhostEl.style.cssText = `
    position: fixed;
    left: ${rect.left}px;
    top: ${rect.top}px;
    width: ${rect.width}px;
    height: ${rect.height}px;
    opacity: 0.75;
    pointer-events: none;
    z-index: 9999;
    will-change: transform;
    border-radius: inherit;
    transition: none;
  `
  document.body.appendChild(dragGhostEl)

  document.addEventListener('touchmove', onTouchMoveDrag, { passive: false })
  document.addEventListener('touchend', onTouchEndDrag, { passive: true })
  document.addEventListener('touchcancel', onTouchCancelDrag, { passive: true })
  document.addEventListener('pointerup', onTouchEndDrag, { passive: true })
  document.addEventListener('pointercancel', onTouchCancelDrag, { passive: true })
  window.addEventListener('blur', onTouchCancelDrag)
}

function removeTouchDragListeners() {
  document.removeEventListener('touchmove', onTouchMoveDrag)
  document.removeEventListener('touchend', onTouchEndDrag)
  document.removeEventListener('touchcancel', onTouchCancelDrag)
  document.removeEventListener('pointerup', onTouchEndDrag)
  document.removeEventListener('pointercancel', onTouchCancelDrag)
  window.removeEventListener('blur', onTouchCancelDrag)
}

function onTouchMoveDrag(e: TouchEvent) {
  if (!dragGhostEl) return
  e.preventDefault()

  const touch = e.touches[0]
  const ghostW = dragGhostEl.offsetWidth
  const ghostH = dragGhostEl.offsetHeight

  dragGhostEl.style.left = `${touch.clientX - ghostW / 2}px`
  dragGhostEl.style.top = `${touch.clientY - ghostH / 2}px`

  // Hit-test for drop target
  dragGhostEl.style.display = 'none'
  const el = document.elementFromPoint(touch.clientX, touch.clientY) as HTMLElement | null
  dragGhostEl.style.display = ''

  // Clear old drop target
  if (dropTargetEl) {
    dropTargetEl.classList.remove('drop-target-active')
    dropTargetEl = null
  }

  if (el && gridRef.value?.contains(el)) {
    const btn = el.closest('[data-button-id]') as HTMLElement | null
    const placeholder = el.closest('.button-placeholder') as HTMLElement | null
    const targetEl = btn || placeholder
    if (targetEl && targetEl.dataset.buttonId !== dragSourceId) {
      dropTargetEl = targetEl
      dropTargetEl.classList.add('drop-target-active')
    }
  }
}

function onTouchEndDrag() {
  finishDrag(true)
}

// touchcancel/pointercancel/blur — the drag never landed, so no drop.
// Without these a cancelled touch (scroll takeover, gesture conflict,
// backgrounded app) leaves the fixed ghost + armed listeners forever.
function onTouchCancelDrag() {
  finishDrag(false)
}

function finishDrag(executeDrop: boolean) {
  if (!isDraggingActive.value) return
  removeTouchDragListeners()

  // Clean up ghost
  if (dragGhostEl) {
    dragGhostEl.remove()
    dragGhostEl = null
  }

  // Clean up source styling
  if (gridRef.value && dragSourceId) {
    const sourceEl = gridRef.value.querySelector(`[data-button-id="${dragSourceId}"]`) as HTMLElement | null
    sourceEl?.classList.remove('dragging-source')
  }

  // Execute drop: swap with an occupied cell, move into an empty one
  if (executeDrop && dropTargetEl && dragSourceId) {
    dropTargetEl.classList.remove('drop-target-active')
    const targetId = dropTargetEl.dataset.buttonId

    if (targetId && targetId !== dragSourceId) {
      let landed = false
      if (targetId.startsWith('placeholder-')) {
        const pos = parsePlaceholderPosition(dropTargetEl)
        if (pos) {
          emit('buttonMove', dragSourceId, pos)
          landed = true
        }
      } else if (renderedPage.value.buttons.some(b => b.id === targetId)) {
        // Swap must be one atomic store op — two sequential moves both fail
        // the collision check because the other button hasn't left yet.
        emit('buttonSwap', dragSourceId, targetId)
        landed = true
      }

      if (landed) {
        vibrate(100)

        // Spring-in animation on the source button's new cell
        const capturedSourceId = dragSourceId
        nextTick(() => {
          const newEl = gridRef.value?.querySelector(`[data-button-id="${capturedSourceId}"]`) as HTMLElement | null
          if (newEl) {
            newEl.classList.add('spring-in')
            newEl.addEventListener('animationend', () => newEl.classList.remove('spring-in'), { once: true })
          }
        })
      }
    }
    dropTargetEl = null
  }

  isDraggingActive.value = false
  dragSourceId = null
}

// ── Escape key to exit edit mode ───────────────────────────────────────────

function handleEscapeKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.isEditMode) {
    emit('exitEditMode')
  }
}

function parsePlaceholderPosition(placeholderElement: HTMLElement): { row: number; col: number } | null {
  const placeholderId = placeholderElement.dataset.buttonId
  if (!placeholderId?.startsWith('placeholder-')) return null

  const positionParts = placeholderId.replace('placeholder-', '').split('-')
  if (positionParts.length !== 2) return null

  const row = Number.parseInt(positionParts[0], 10)
  const col = Number.parseInt(positionParts[1], 10)
  if (Number.isNaN(row) || Number.isNaN(col)) return null

  return { row, col }
}

function resolveDropPosition(clientX: number, clientY: number): { row: number; col: number } | null {
  const dropElement = document.elementFromPoint(clientX, clientY) as HTMLElement | null
  if (!dropElement || !gridRef.value) return null

  const placeholderElement = dropElement.closest('.button-placeholder') as HTMLElement | null
  if (placeholderElement) {
    return parsePlaceholderPosition(placeholderElement)
  }

  if (!gridRef.value.contains(dropElement)) return null

  const gridRect = gridRef.value.getBoundingClientRect()
  const { rows, cols } = props.page.grid_config
  const cellWidth = gridRect.width / cols
  const cellHeight = gridRect.height / rows
  const col = Math.floor((clientX - gridRect.left) / cellWidth)
  const row = Math.floor((clientY - gridRect.top) / cellHeight)

  if (row < 0 || row >= rows || col < 0 || col >= cols) return null
  return { row, col }
}

function handleGlobalTouchDrop(event: Event) {
  if (!props.isEditMode) return

  const customEvent = event as CustomEvent<{
    payload: { type: string; data: unknown }
    clientX: number
    clientY: number
  }>

  const { payload, clientX, clientY } = customEvent.detail
  if (payload.type !== 'action') return

  const dropPosition = resolveDropPosition(clientX, clientY)
  if (!dropPosition) return

  emit('actionDrop', payload.data, dropPosition)
  document.dispatchEvent(new CustomEvent('vdock-touch-drop-complete'))
}

onMounted(() => {
  document.addEventListener('keydown', handleEscapeKey)
  document.addEventListener('vdock-touch-drop', handleGlobalTouchDrop as EventListener)

  // Measure the grid's host (parent), not the grid itself — in compact
  // mode the grid's own height becomes content-driven and would feed back.
  const host = gridRef.value?.parentElement
  if (host) {
    hostSize.value = { w: host.clientWidth, h: host.clientHeight }
    hostObserver = new ResizeObserver(entries => {
      const rect = entries[0].contentRect
      hostSize.value = { w: rect.width, h: rect.height }
    })
    hostObserver.observe(host)
  }
})

onUnmounted(() => {
  hostObserver?.disconnect()
  document.removeEventListener('keydown', handleEscapeKey)
  document.removeEventListener('vdock-touch-drop', handleGlobalTouchDrop as EventListener)
  // Clean up any in-flight drag: ghost, listeners, drop-target highlight.
  finishDrag(false)
})

// ── HTML5 drag and drop ────────────────────────────────────────────────────

const isDragOver = ref(false)
const highlightedSlot = ref<{ row: number; col: number } | null>(null)

// Drag and drop handlers
function handleDragOver(e: DragEvent) {
  e.preventDefault()
  // Don't stop propagation - let the event bubble to parent containers like DockedSidebar
  e.dataTransfer!.dropEffect = 'copy'
}

function handleDragEnter(e: DragEvent) {
  e.preventDefault()
  // Don't stop propagation - let the event bubble to parent containers like DockedSidebar
  isDragOver.value = true
}

function handleDragLeave(e: DragEvent) {
  e.preventDefault()
  // Don't stop propagation - let the event bubble to parent containers like DockedSidebar
  isDragOver.value = false
}

function handleDrop(e: DragEvent) {
  e.preventDefault()
  isDragOver.value = false
  highlightedSlot.value = null

  if (!props.isEditMode) return

  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
  const x = e.clientX - rect.left
  const y = e.clientY - rect.top

  // Calculate grid position
  const { rows, cols } = props.page.grid_config
  const cellWidth = rect.width / cols
  const cellHeight = rect.height / rows

  const col = Math.floor(x / cellWidth)
  const row = Math.floor(y / cellHeight)

  // Ensure position is within bounds
  if (row < 0 || row >= rows || col < 0 || col >= cols) return

  // Check for button drop first
  const buttonData = e.dataTransfer?.getData('application/vdock-button')
  if (buttonData) {
    try {
      const button = JSON.parse(buttonData)
      emit('buttonMove', button.id, { row, col })
      e.stopPropagation() // Only stop propagation if we handled the drop
      return
    } catch (error) {
      console.error('Error handling button drop:', error)
    }
  }

  // Check for action drop
  const actionData = e.dataTransfer?.getData('application/vdock-action')
  if (actionData) {
    try {
      const action = JSON.parse(actionData)
      emit('actionDrop', action, { row, col })
      e.stopPropagation() // Only stop propagation if we handled the drop
    } catch (error) {
      console.error('Error handling action drop:', error)
    }
  }
}

function handlePlaceholderDragOver(e: DragEvent) {
  e.preventDefault()
  e.stopPropagation()
}

function handlePlaceholderClick(row: number, col: number) {
  if (props.isEditMode) {
    emit('placeholderClick', { row, col })
  }
}

function handlePlaceholderDragEnter(e: DragEvent, placeholder: { row: number; col: number }) {
  e.preventDefault()
  e.stopPropagation()
  highlightedSlot.value = placeholder
}

function handlePlaceholderDragLeave(e: DragEvent, placeholder: { row: number; col: number }) {
  e.preventDefault()
  e.stopPropagation()
  if (highlightedSlot.value?.row === placeholder.row && highlightedSlot.value?.col === placeholder.col) {
    highlightedSlot.value = null
  }
}

</script>

<style scoped>
.deck-grid {
  background-color: transparent;
  user-select: none;
  touch-action: pan-y; /* Allow vertical scrolling but enable custom horizontal gestures */
  transition: background-color var(--transition-fast);
  margin: 0 auto;
  max-width: 100vw;
  max-height: 100%;
}

.deck-grid.pan-columns {
  touch-action: pan-x pan-y;
  overscroll-behavior-x: contain;
}
.deck-grid.drag-over {
  background-color: var(--color-primary-light);
  border: 2px dashed var(--color-primary);
}

/* DL-057 compact mode: cells can be smaller than DeckButton's 60px floor
   and the 64px icon tile — let them shrink, and thin the internal
   scrollbar on touch screens. */
.deck-grid.compact-cells :deep(.deck-button) {
  min-width: 0;
  min-height: 0;
}

.deck-grid.compact-cells :deep(.button-content) {
  padding: 6px 4px;
  gap: 3px;
}

.deck-grid.compact-cells :deep(.button-icon):has(.fontawesome-icon):not(:has(.media-container)),
.deck-grid.compact-cells :deep(.button-icon):has(.custom-icon):not(:has(.media-container)) {
  min-width: 0;
  min-height: 0;
  padding: 6px;
  border-radius: 12px;
}

.deck-grid.compact-cells::-webkit-scrollbar {
  width: 4px;
}

.deck-grid.compact-cells {
  scrollbar-width: thin;
}

/* Edit mode: wiggle all buttons — opt-in via Settings ("Wiggle buttons in
   edit mode", default off). The always-visible edit overlay (minus badge +
   edit/copy) marks edit mode when the wiggle is off. */
.deck-grid.wiggle-buttons .deck-button:not(.dragging-source) {
  animation: btn-wiggle 0.3s ease-in-out infinite alternate;
}

@keyframes btn-wiggle {
  0% { transform: rotate(-1.5deg); }
  100% { transform: rotate(1.5deg); }
}

/* Dim non-dragging buttons when a drag is in progress */
.deck-grid.dragging-active .deck-button:not(.dragging-source) {
  filter: brightness(0.6);
  transition: filter 0.15s ease;
}

/* Slider resize chips — a +/− handle pair straddling the slider's right
   edge. Anchored to the slider's last column with justify-self:end +
   translateX(50%), so each chip centres exactly on the outer edge.
   Widen sits 17px above centre, narrow 17px below; a lone chip recentres. */
.slider-resize-chip {
  justify-self: end;
  align-self: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.35);
  background: var(--color-primary, #4aa3ff);
  color: #fff;
  font-size: calc(11px * min(var(--touch-multiplier, 1), 1.25));
  cursor: pointer;
  z-index: 45; /* above the buttons' edit overlay */
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
  transition: transform 150ms var(--ease-out, ease-out), background 150ms var(--ease-out, ease-out);
}

.slider-resize-chip.widen { transform: translateX(50%) translateY(calc(-1 * var(--chip-offset, 17px))); }
.slider-resize-chip.shrink { transform: translateX(50%) translateY(var(--chip-offset, 17px)); background: rgba(30, 41, 59, 0.92); }
.slider-resize-chip.widen.solo,
.slider-resize-chip.shrink.solo { transform: translateX(50%); }

.slider-resize-chip.widen:hover { transform: translateX(50%) translateY(calc(-1 * var(--chip-offset, 17px))) scale(1.15); }
.slider-resize-chip.shrink:hover { transform: translateX(50%) translateY(var(--chip-offset, 17px)) scale(1.15); background: rgba(51, 65, 85, 0.95); }
.slider-resize-chip.widen.solo:hover,
.slider-resize-chip.shrink.solo:hover { transform: translateX(50%) scale(1.15); }

.slider-resize-chip.widen:active { transform: translateX(50%) translateY(calc(-1 * var(--chip-offset, 17px))) scale(0.95); }
.slider-resize-chip.shrink:active { transform: translateX(50%) translateY(var(--chip-offset, 17px)) scale(0.95); }

/* Now Playing bottom-edge chips: centred on the lower edge, the pair side by side. */
.card-resize-chip {
  justify-self: center;
  align-self: end;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.35);
  background: var(--color-primary, #4aa3ff);
  color: #fff;
  font-size: clamp(0.65rem, 1vw + 0.4rem, 0.8rem);
  cursor: pointer;
  z-index: 45;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
  transition: transform 150ms var(--ease-out, ease-out);
}
.card-resize-chip.grow { transform: translateX(-17px) translateY(50%); }
.card-resize-chip.shorten { transform: translateX(17px) translateY(50%); background: rgba(30, 41, 59, 0.92); }
.card-resize-chip.grow:hover { transform: translateX(-17px) translateY(50%) scale(1.15); }
.card-resize-chip.shorten:hover { transform: translateX(17px) translateY(50%) scale(1.15); }

/* DL-147: finger-sized chips on tablets, spaced so the pair does not overlap. */
html.device-tablet .slider-resize-chip {
  --chip-offset: 24px;
  width: 44px;
  height: 44px;
}
.slider-resize-chip.widen.solo:active,
.slider-resize-chip.shrink.solo:active { transform: translateX(50%) scale(0.95); }

/* Drop target highlight */
.drop-target-active {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

/* Spring-in animation for dropped button */
@keyframes spring-in {
  0% { transform: scale(0.75); opacity: 0.6; }
  60% { transform: scale(1.12); }
  80% { transform: scale(0.96); }
  100% { transform: scale(1); opacity: 1; }
}

.spring-in {
  animation: spring-in 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
}

.button-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: transparent;
  border: 2px dashed transparent;
  border-radius: 24px;
  cursor: pointer;
  transition: all var(--transition-fast);
  color: transparent;
  min-width: min(100%, 60px);
  min-height: min(100%, 60px);
}

/* "+" sits inside its own translucent circle, matching the mockup's
   dedicated Add tile. */
.button-placeholder > svg {
  width: 44px;
  height: 44px;
  padding: 12px;
  box-sizing: border-box;
  border-radius: 50%;
  background: transparent;
}

.button-placeholder.is-edit-mode > svg {
  background: rgba(255, 255, 255, 0.12);
}

.button-placeholder.is-edit-mode {
  border-color: rgba(255, 255, 255, 0.5);
  background-color: rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.85);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1);
}

/* Hover reveal only in edit mode — outside it the "+" tiles stay invisible
   (clicks still quick-add; drags still highlight via .is-highlighted). */
.button-placeholder.is-edit-mode:hover {
  background-color: rgba(255, 255, 255, 0.12);
  border-color: rgba(74, 163, 255, 0.7);
  color: #fff;
  transform: scale(1.05);
  box-shadow:
    0 0 15px rgba(74, 163, 255, 0.25),
    inset 0 1px 0 rgba(255, 255, 255, 0.1);
}

.button-placeholder.is-highlighted {
  background-color: rgba(74, 163, 255, 0.2);
  border-color: #4aa3ff;
  border-style: solid;
  color: #fff;
  transform: scale(1.08);
  box-shadow:
    0 0 20px rgba(74, 163, 255, 0.5),
    inset 0 1px 0 rgba(255, 255, 255, 0.2);
}

.button-placeholder:active {
  transform: scale(0.95);
  box-shadow:
    0 1px 4px rgba(0, 0, 0, 0.1),
    0 0 2px rgba(0, 0, 0, 0.05),
    inset 0 2px 4px rgba(0, 0, 0, 0.05);
}
</style>
