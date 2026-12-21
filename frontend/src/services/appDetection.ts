/**
 * App Detection — live "is this scene's app running" state.
 *
 * Polls /api/app-monitor/detected-profiles on an interval and exposes two
 * reactive sets: `detectedProfiles` (app-profile ids whose process is up —
 * terminal agents matched by session marker, editors by exe) and
 * `runningExes` (all running process names, for custom integrations that
 * point at arbitrary exes).
 *
 * Scene → app resolution, most specific first:
 *   1. `scene.appId` (stamped by template adds / auto-create), normalized
 *      through `canonicalAppId` — 'claude' and friends are plugin/template
 *      ids, not profile ids. A stamped id is trusted until profiles have
 *      loaded to verify it (or if the load failed); afterwards an id naming
 *      no profile falls through instead of shadowing the weaker signals.
 *   2. button command ids — a scene whose buttons invoke `cc_prompt`,
 *      `cursor_chat`, … belongs to the profile that owns those commands.
 *      This is the strongest signal on real profiles: saved scenes rarely
 *      carry app metadata, but their buttons always carry command ids.
 *   3. `triggeredByApp` / integration exe → profile id via /api/app-profiles.
 *      Host terminal exes must resolve through the marker-verified profile,
 *      never the running-exe list (an open cmd.exe is not a Claude session).
 *   4. scene name equal to a profile id/label — a hand-built scene named
 *      "Cursor" or "Claude Code" resolves like a stamped one.
 *   5. unknown custom exe → raw running-exe check.
 *
 * Module-level singleton: one poller no matter how many consumers.
 */
import { exeKey } from '@/utils/appExe'
import { ref, shallowRef, type Ref } from 'vue'
import apiClient from '@/api/client'
import type { AppProfileDto } from '@/api/appProfiles'
import { canonicalAppId, normalizeAppKey } from '@/data/appBackgrounds'
import { templateCategories } from '@/data/appTemplates'
import type { Scene, AppIntegration } from '@/types'

const detectedProfiles: Ref<Set<string>> = ref(new Set())
const runningExes: Ref<Set<string>> = ref(new Set())
/** Full profile DTOs by id — reactive so consumers re-render once loaded. */
const profilesById = shallowRef<Map<string, AppProfileDto>>(new Map())

/** exe (lowercase) → profile id, command id → profile id — built from
 * /api/app-profiles. Last write wins, same rule the backend uses for shared
 * host exes. */
const profileIdByExe = new Map<string, string>()
const profileIdByCommand = new Map<string, string>()

let timer: number | null = null
let inflight = false
let profilesLoaded = false
let loadProfileMapsPromise: Promise<void> | null = null

const POLL_MS = 10_000
/** Retry backoff for a failed /api/app-profiles fetch. With app scanning off
 * (the default — DL-057), nothing else re-polls, so a single transient
 * failure (e.g. a phone's first request right after joining the LAN) would
 * otherwise leave state_actions unresolved forever — see DL-065 follow-up. */
const PROFILE_LOAD_RETRY_DELAYS_MS = [1000, 3000, 8000]

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

/** Load /api/app-profiles once, retrying a few times on failure. Detection
 * polling calls it too; consumers that need profiles while scanning is off
 * (the agent bar, the mobile console) call it directly. Concurrent callers
 * share the same in-flight request instead of firing duplicate fetches. */
export async function loadProfileMaps(): Promise<void> {
  if (profilesLoaded) return
  if (loadProfileMapsPromise) return loadProfileMapsPromise

  loadProfileMapsPromise = (async () => {
    for (let attempt = 0; attempt <= PROFILE_LOAD_RETRY_DELAYS_MS.length; attempt++) {
      try {
        const res = await apiClient.get('/app-profiles')
        const loadedProfiles: AppProfileDto[] = res?.data?.profiles ?? []
        profilesById.value = new Map(loadedProfiles.map(profile => [profile.id, profile]))
        for (const p of loadedProfiles) {
          for (const exe of p.exes ?? []) {
            profileIdByExe.set(String(exe).toLowerCase(), p.id)
          }
          for (const cmd of p.commands ?? []) {
            if (cmd?.id) profileIdByCommand.set(String(cmd.id), p.id)
          }
          // Plugin action types the profile owns (e.g. claude_pack's
          // claude_prompt) vote for the profile exactly like command ids.
          for (const t of p.action_types ?? []) {
            profileIdByCommand.set(String(t), p.id)
          }
        }
        profilesLoaded = true
        return
      } catch {
        const retryDelayMs = PROFILE_LOAD_RETRY_DELAYS_MS[attempt]
        if (retryDelayMs === undefined) return
        await delay(retryDelayMs)
      }
    }
  })()

  try {
    await loadProfileMapsPromise
  } finally {
    loadProfileMapsPromise = null
  }
}

async function poll(): Promise<void> {
  if (inflight) return
  inflight = true
  try {
    await loadProfileMaps()
    const res = await apiClient.get('/app-monitor/detected-profiles')
    const data = res?.data ?? {}
    detectedProfiles.value = new Set(data.detected_profiles ?? [])
    runningExes.value = new Set(data.running_exes ?? [])
  } catch {
    // Backend unreachable (Electron restart, dev without backend) — keep the
    // last known state rather than blanking every indicator.
  } finally {
    inflight = false
  }
}

/** Start polling. Idempotent — safe to call from multiple mounts. */
export function startAppDetection(): void {
  if (timer !== null) return
  poll()
  timer = window.setInterval(poll, POLL_MS)
}

export function stopAppDetection(): void {
  if (timer !== null) {
    clearInterval(timer)
    timer = null
  }
  // Clearing the sets flips every sceneAppIsLive result to false — the dots
  // disappear the moment scanning is disabled rather than lingering stale.
  detectedProfiles.value = new Set()
  runningExes.value = new Set()
}

/** Profile owning the most command-typed button actions in the scene. */
function profileIdBySceneCommands(
  scene: Pick<Scene, 'pages'>,
): string | null {
  const votes = new Map<string, number>()
  for (const page of scene.pages ?? []) {
    for (const button of page.buttons ?? []) {
      const pid = button.action?.type
        ? profileIdByCommand.get(button.action.type)
        : undefined
      if (pid) votes.set(pid, (votes.get(pid) ?? 0) + 1)
    }
  }
  let best: string | null = null
  let bestVotes = 0
  for (const [pid, n] of votes) {
    if (n > bestVotes) {
      best = pid
      bestVotes = n
    }
  }
  return best
}

/** Weakest signal: the scene's own name. Only exact normalized equality with
 * a profile id/label (or an alias key — a scene literally called "Claude" is
 * the Claude Code surface as far as the deck is concerned) counts, so "My
 * Cursor tricks" never resolves. */
function profileIdBySceneName(name?: string): string | null {
  const key = normalizeAppKey(name)
  if (!key) return null
  const aliasTarget = canonicalAppId(key)
  for (const [id, profile] of profilesById.value) {
    if (key === normalizeAppKey(id) || key === normalizeAppKey(profile.label) || aliasTarget === id) {
      return id
    }
  }
  return null
}

type SceneLink = Pick<Scene, 'id' | 'name' | 'appId' | 'triggeredByApp' | 'pages'>

function sceneExe(scene: SceneLink, integrations?: readonly AppIntegration[]): string | null {
  const integ = integrations?.find(i => i.sceneId === scene.id && i.enabled)
  const exe = scene.triggeredByApp ?? integ?.appExe
  return exe ? exe.toLowerCase() : null
}

/** The app-profile id a scene belongs to, or null (see resolution order above). */
function resolveSceneProfileId(
  scene: SceneLink,
  integrations?: readonly AppIntegration[],
): string | null {
  // Desktop surfaces must never inherit CLI status/actions from a shared host.
  if (scene.appId === 'claude-cowork' || scene.appId === 'chatgpt') return scene.appId
  const stampedId = canonicalAppId(scene.appId)
  // Trusted until profiles load (they're the verifier) — or when the load
  // ultimately failed, in which case the raw stamp is the best guess anyway.
  if (stampedId && (!profilesLoaded || profilesById.value.has(stampedId))) return stampedId
  const commandProfile = profileIdBySceneCommands(scene)
  if (commandProfile) return commandProfile
  const exe = sceneExe(scene, integrations)
  const byExe = exe ? profileIdByExe.get(exe) : undefined
  if (byExe) return byExe
  return profileIdBySceneName(scene.name)
}

/** The app's live state for a scene, or false when it isn't app-linked. */
export function sceneAppIsLive(
  scene: SceneLink,
  integrations?: readonly AppIntegration[],
): boolean {
  // Read both refs unconditionally — an early return before a `.value` read
  // leaves the calling render with no dependency on poll results, and the
  // dot would never appear once detection resolves.
  const detected = detectedProfiles.value
  const running = runningExes.value

  const profileId = resolveSceneProfileId(scene, integrations)
  // Known app → trust the marker/exe-verified profile detection. Unknown
  // exe (custom integration, e.g. spotify.exe) → raw running check.
  if (profileId) return detected.has(profileId)
  const exe = sceneExe(scene, integrations)
  return exe ? running.has(exe) : false
}

/** The full app profile a scene belongs to, once profiles have loaded. */
export function sceneAppProfile(
  scene: SceneLink,
  integrations?: readonly AppIntegration[],
): AppProfileDto | null {
  const profiles = profilesById.value
  const profileId = resolveSceneProfileId(scene, integrations)
  return profileId ? profiles.get(profileId) ?? null : null
}

/* --- Scene → gallery logo (DL-086) --------------------------------------
   Scenes carry the same id space as gallery templates: appId is stamped
   with the template id on apply, and appIdForExe stamps the same ids on
   auto-created scenes. Profile ids that don't share a template id are
   aliased below. No logo asset → null → callers keep the FA icon. */
const LOGO_BY_ID = new Map<string, string>()
// Scenes made by hand carry no appId; a scene named like a gallery app ("GitHub") still gets its logo.
const LOGO_BY_NAME = new Map<string, string>()
for (const cat of templateCategories) {
  for (const t of cat.templates) {
    if (t.logo) {
      LOGO_BY_ID.set(t.id, t.logo)
      LOGO_BY_NAME.set(t.name.trim().toLowerCase(), t.logo)
    }
  }
}
// Apps with a logo but no gallery template, keyed by exeKey() of the scene's app.
const LOGO_BY_EXE: Record<string, string> = {
  spotify: '/logos/spotify-color.png',
}
const PROFILE_TO_TEMPLATE_ID: Record<string, string> = {
  'copilot': 'github-copilot',
}

/** The gallery logo for a scene's app, or null when none is bundled. */
export function sceneLogo(
  scene: SceneLink,
  integrations?: readonly AppIntegration[],
): string | null {
  const stamped = scene.appId ?? null
  if (stamped) {
    // Raw template id first — 'claude' (assistant) and 'claude-code' are
    // distinct gallery entries with distinct logos; canonicalizing
    // 'claude'→'claude-code' would grab the wrong one.
    const direct = LOGO_BY_ID.get(stamped)
    if (direct) return direct
    const canonical = canonicalAppId(stamped) ?? stamped
    const viaProfile = LOGO_BY_ID.get(canonical)
      ?? LOGO_BY_ID.get(PROFILE_TO_TEMPLATE_ID[canonical] ?? '')
    if (viaProfile) return viaProfile
  }
  const exeLogo = LOGO_BY_EXE[exeKey(sceneExe(scene, integrations))]
  if (exeLogo) return exeLogo
  const profileId = resolveSceneProfileId(scene, integrations)
  if (!profileId) return LOGO_BY_NAME.get((scene.name ?? '').trim().toLowerCase()) ?? null
  const tid = PROFILE_TO_TEMPLATE_ID[profileId] ?? profileId
  return LOGO_BY_ID.get(tid) ?? null
}

export { detectedProfiles, runningExes }
