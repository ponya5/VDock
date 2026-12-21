import { nextTick } from 'vue'
import { describe, it, expect, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import type { NowPlayingTrack } from '@/services/nowPlaying'
import NowPlayingProgress from '@/components/NowPlayingProgress.vue'

const seek = vi.hoisted(() => vi.fn())
vi.mock('@/services/nowPlaying', () => ({ seekNowPlaying: seek }))

async function pointer(slider: HTMLElement, type: string, clientX = 50) {
  slider.dispatchEvent(new PointerEvent(type, { pointerId: 1, button: 0, clientX }))
  await nextTick()
}

const track: NowPlayingTrack = {
  title: 'Title', artist: 'Artist', album: 'Album', source_app: 'Spotify',
  playing: false, ts: 1, position_s: 0, duration_s: 200, can_seek: true, has_art: false,
}

describe('Now Playing position', () => {
  it('shows zero, advances while playing, and freezes on pause', async () => {
    vi.useFakeTimers()
    const wrapper = mount(NowPlayingProgress, { props: { track } })
    try {
      expect(wrapper.text()).toContain('0:00')
      await wrapper.setProps({ track: { ...track, playing: true, receivedAt: Date.now() } })
      await vi.advanceTimersByTimeAsync(5000)
      expect(wrapper.attributes('aria-valuenow')).toBe('5')
      await wrapper.setProps({ track: { ...track, position_s: 5 } })
      await vi.advanceTimersByTimeAsync(2000)
      expect(wrapper.attributes('aria-valuenow')).toBe('5')
    } finally { wrapper.unmount(); vi.useRealTimers() }
  })

  it('previews during drag, commits once, and restores on a rejected seek', async () => {
    seek.mockReset().mockRejectedValue(new Error('unconfirmed'))
    const wrapper = mount(NowPlayingProgress, { props: { track } })
    const slider = wrapper.element as HTMLElement
    slider.setPointerCapture = vi.fn()
    vi.spyOn(wrapper.get('.np-rail').element, 'getBoundingClientRect').mockReturnValue({ left: 0, width: 200 } as DOMRect)
    await pointer(slider, 'pointerdown')
    await pointer(slider, 'pointermove', 150)
    expect(wrapper.attributes('aria-valuenow')).toBe('150')
    expect(seek).not.toHaveBeenCalled()
    await pointer(slider, 'pointerup', 150)
    await flushPromises()
    expect(seek).toHaveBeenCalledExactlyOnceWith(track, 150)
    expect(wrapper.attributes('aria-valuenow')).toBe('0')
    expect(wrapper.text()).toContain('Seek failed')
    wrapper.unmount()
  })

  it('discards cancelled or superseded drags and respects non-seekable players', async () => {
    seek.mockReset()
    const wrapper = mount(NowPlayingProgress, { props: { track } })
    const slider = wrapper.element as HTMLElement
    slider.setPointerCapture = vi.fn()
    vi.spyOn(wrapper.get('.np-rail').element, 'getBoundingClientRect').mockReturnValue({ left: 0, width: 200 } as DOMRect)
    await pointer(slider, 'pointerdown')
    await pointer(slider, 'pointercancel')
    await pointer(slider, 'pointerup')
    await pointer(slider, 'pointerdown')
    await wrapper.setProps({ track: { ...track, title: 'Next', ts: 2 } })
    await pointer(slider, 'pointerup')
    await wrapper.setProps({ track: { ...track, can_seek: false } })
    await wrapper.trigger('keydown', { key: 'ArrowRight' })
    expect(wrapper.attributes('role')).toBe('progressbar')
    expect(seek).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
