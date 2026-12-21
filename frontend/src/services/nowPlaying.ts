import { computed, reactive } from 'vue'
import socketClient from '@/api/socket'
import apiClient from '@/api/client'
import { updateNowPlaying } from './conditionalState'

/**
 * Now Playing (DL-116): what the OS media flyout shows — track, artist,
 * source app, play state — pushed by the backend SMTC monitor as
 * `now_playing` on change only. GET /api/now-playing re-syncs a freshly
 * loaded or reconnected client; album art stays out of the payload and is
 * fetched from GET /api/now-playing/art (cache-busted by the track's ts).
 */

export interface NowPlayingTrack {
  playing: boolean
  title: string
  artist: string
  album: string
  source_app: string
  /** DL-135 session: detected content site — 'youtube', 'spotify',
      'netflix', 'twitch', … — '' when it can't be attributed (browsers
      only say "chrome.exe"; the backend reads window titles). */
  site?: string
  /** Present only while the app reports a position. */
  position_s?: number
  can_seek?: boolean
  receivedAt?: number
  /** 0/undefined means unknown — the widget hides its progress bar then. */
  duration_s?: number
  has_art: boolean
  ts: number
}

export type NowPlayingIcon = readonly [string, string]

// Sites that have a recognizable brand glyph in free-brands (Netflix has
// none — it stays on the generic/app fallback).
const SITE_ICONS: Record<string, NowPlayingIcon> = {
  youtube: ['fab', 'youtube'],
  spotify: ['fab', 'spotify'],
  twitch: ['fab', 'twitch'],
}

const SITE_LABELS: Record<string, string> = {
  youtube: 'YouTube',
  spotify: 'Spotify',
  netflix: 'Netflix',
  twitch: 'Twitch',
}

// When the site couldn't be detected, the source *app* still maps to a
// brand icon for the usual players.
const APP_ICONS: [hint: string, icon: NowPlayingIcon][] = [
  ['spotify', ['fab', 'spotify']],
  ['youtube', ['fab', 'youtube']],
  ['chrome', ['fab', 'chrome']],
  ['msedge', ['fab', 'edge']],
  ['edge', ['fab', 'edge']],
  ['firefox', ['fab', 'firefox-browser']],
  ['brave', ['fab', 'brave']],
  ['opera', ['fab', 'opera']],
]

/** Brand icon for the track's origin — site first, then the app. Null
 *  means "no brand known" → callers fall back to the music note. */
export function nowPlayingIcon(
  track: NowPlayingTrack | null | undefined,
): NowPlayingIcon | null {
  if (!track) return null
  const site = (track.site || '').toLowerCase()
  if (site && SITE_ICONS[site]) return SITE_ICONS[site]
  const app = (track.source_app || '').toLowerCase()
  for (const [hint, icon] of APP_ICONS) {
    if (app.includes(hint)) return icon
  }
  return null
}

/** Human label for the kicker — "YouTube" beats "chrome.exe". */
export function nowPlayingSourceLabel(
  track: NowPlayingTrack | null | undefined,
): string {
  if (!track) return ''
  const site = (track.site || '').toLowerCase()
  if (site && SITE_LABELS[site]) return SITE_LABELS[site]
  const raw = (track.source_app || '').trim()
  if (!raw) return ''
  const cleaned = raw.replace(/\.exe$/i, '').split(/[!_.]/)[0] || raw
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
}

interface NowPlayingState {
  /** null until the first socket event or REST sync — the widget's
      "still loading" signal, distinct from a definitive unsupported. */
  available: boolean | null
  /** Normalized: the empty "nothing plays" payload becomes null. */
  track: NowPlayingTrack | null
}

const state = reactive<NowPlayingState>({ available: null, track: null })
const access = reactive<{ denied: string[] }>({ denied: [] })
let initialized = false

// An <img src> can't send the Bearer header, so with the deck locked the art
// endpoint 401s and the image breaks. Fetch it through apiClient and expose a
// data: URL — the backend CSP allows `img-src data:` but not `blob:`.
const art = reactive<{ src: string | null, key: string }>({ src: null, key: '' })

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error ?? new Error('Could not read album art'))
    reader.readAsDataURL(blob)
  })
}

function clearArt(): void {
  art.src = null
  art.key = ''
}

async function loadArt(track: NowPlayingTrack): Promise<void> {
  const key = JSON.stringify([track.source_app, track.title, track.artist, track.album])
  if (art.key === key) return
  art.key = key
  try {
    const response = await apiClient.get(
      '/now-playing/art',
      { ts: track.ts },
      { responseType: 'blob' },
    )
    const dataUrl = await blobToDataUrl(response.data as Blob)
    if (art.key !== key) return // a newer track superseded this fetch
    art.src = dataUrl
  } catch (error) {
    if (art.key !== key) return
    console.warn('Could not load now-playing art:', error)
    clearArt()
  }
}

function applyTrack(payload: NowPlayingTrack | null | undefined): void {
  state.track = payload?.title ? { ...payload, receivedAt: Date.now() } : null
  if (state.track?.has_art) void loadArt(state.track)
  else clearArt()
}

export async function seekNowPlaying(track: NowPlayingTrack, position: number): Promise<void> {
  const { data } = await apiClient.post('/now-playing/seek', { ts: track.ts, position_s: position })
  if (!data?.success || !Number.isFinite(data.track?.position_s)) throw new Error('Seek unconfirmed')
  // The socket may already have delivered this seek or the next song.
  if (state.track?.ts === track.ts) applyTrack(data.track)
}

async function syncFromBackend(): Promise<void> {
  try {
    const before = state.track
    const response = await apiClient.get('/now-playing')
    if (before !== state.track) return
    state.available = Boolean(response.data?.available)
    access.denied = response.data?.access_denied ?? []
    applyTrack(response.data?.track)
    // The transport key and rules also need this snapshot before the first change event.
    updateNowPlaying(state.track)
  } catch (error) {
    // Keep whatever we had — a stale reading beats an empty widget.
    console.warn('Could not load now-playing state:', error)
  }
}

export function initNowPlaying(): void {
  if (initialized) return
  initialized = true
  socketClient.on('now_playing', (payload: NowPlayingTrack & { access_denied?: string[] }) => {
    // The monitor only emits where SMTC works — an event implies available.
    state.available = true
    access.denied = payload.access_denied ?? []
    applyTrack(payload)
  })
  socketClient.on('connect', () => { void syncFromBackend() })
  void syncFromBackend()
}

export function useNowPlaying() {
  initNowPlaying()
  const track = computed(() => state.track)
  const playing = computed(() => Boolean(state.track?.playing))
  const available = computed(() => state.available)
  const artUrl = computed(() => (state.track?.has_art ? art.src : null))
  const accessDenied = computed(() => access.denied)
  return { track, playing, available, artUrl, accessDenied }
}
