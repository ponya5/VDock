/**
 * Auto Scene Switcher
 * Automatically switches scenes based on active application and integrations
 */

import { appMonitorService } from './appMonitor'
import { appMatchesExe, exeKey } from '@/utils/appExe'
import { fetchAgentSessions } from '@/api/agentSessions'
import type { RunningApp, AppIntegration } from '@/types'

/** How often to re-check for a Claude session while Cursor stays in front. */
const AGENT_POLL_MS = 3000

class AutoSceneSwitcher {
  private enabled: boolean = false
  private appIntegrations: AppIntegration[] = []
  private onSceneSwitchCallbacks: Array<(sceneId: string, appExe: string) => void> = []
  private boundHandleAppChange: ((app: RunningApp) => void) | null = null
  // DL-159: Claude CLI inside Cursor → Claude scene. Resolver + switch live in
  // App.vue/settings so this stays free of store imports.
  private claudeSceneId: (() => string | null) | null = null
  private claudeAware: () => boolean = () => true
  private agentTimer: ReturnType<typeof setTimeout> | null = null
  private agentApp: RunningApp | null = null
  private focusRevision = 0
  private lastDesktopScene: string | null = null

  rememberDesktopScene(sceneId: string | null): void {
    this.lastDesktopScene = sceneId
  }

  private lastEmitted: string | null = null

  /**
   * Initialize the auto scene switcher
   */
  initialize(appIntegrations: AppIntegration[]): void {
    this.appIntegrations = appIntegrations
  }

  /**
   * Enable auto scene switching
   */
  async enable(): Promise<boolean> {
    if (this.enabled) return true
    if (this.starting) return this.starting
    this.starting = this.start()
    try {
      return await this.starting
    } finally {
      this.starting = null
    }
  }

  private starting: Promise<boolean> | null = null

  private async start(): Promise<boolean> {

    // Store bound reference so we can remove it later
    const started = await appMonitorService.start()
    
    if (started) {
      this.boundHandleAppChange = this.handleAppChange.bind(this)
      appMonitorService.onAppChange(this.boundHandleAppChange)
      this.enabled = true
      console.warn('Auto scene switching enabled')
    }

    return started
  }

  async disable(): Promise<boolean> {
    if (this.starting) await this.starting
    if (!this.enabled) {
      return true
    }

    this.stopAgentWatch()
    if (this.boundHandleAppChange) {
      appMonitorService.offAppChange(this.boundHandleAppChange)
      this.boundHandleAppChange = null
    }

    const stopped = await appMonitorService.stop()
    
    if (stopped) {
      this.enabled = false
      console.warn('Auto scene switching disabled')
    }

    return stopped
  }

  /**
   * Check if auto switching is enabled
   */
  isEnabled(): boolean {
    return this.enabled
  }

  /**
   * Update app integrations
   */
  updateIntegrations(appIntegrations: AppIntegration[]): void {
    this.appIntegrations = appIntegrations
  }

  /**
   * DL-159: where the Claude scene is, and whether the user wants the
   * "Claude running in Cursor → Claude scene" rule at all.
   */
  setClaudeSceneSource(sceneId: () => string | null, enabled: () => boolean): void {
    this.claudeSceneId = sceneId
    this.claudeAware = enabled
  }

  /**
   * Register callback for scene switches
   */
  onSceneSwitch(callback: (sceneId: string, appExe: string) => void): void {
    this.onSceneSwitchCallbacks.push(callback)
  }

  /**
   * Unregister scene switch callback
   */
  offSceneSwitch(callback: (sceneId: string, appExe: string) => void): void {
    const index = this.onSceneSwitchCallbacks.indexOf(callback)
    if (index > -1) {
      this.onSceneSwitchCallbacks.splice(index, 1)
    }
  }

  /**
   * Handle active app change
   */
  private handleAppChange(app: RunningApp): void {
    this.focusRevision++
    if (!this.enabled) {
      return
    }

    // Find matching integration. The scan list stores process names while
    // the macOS monitor reports bundle names ('Spotify.app') — match on
    // normalized identity, not raw equality (DL-025).
    const integration = this.integrationForApp(app)

    const appScene = integration?.sceneId ?? ''
    const terminal = ['terminal', 'iterm2', 'iterm', 'windowsterminal',
      'powershell', 'pwsh', 'wezterm', 'alacritty'].includes(exeKey(app.exe))
    if ((terminal || (appScene && this.isCursor(app) && this.claudeAware())) && this.claudeSceneId?.()) {
      this.startAgentWatch(app, appScene)
      return
    }
    this.stopAgentWatch()
    if (appScene) this.emitSwitch(appScene, app)
  }

  private emitSwitch(sceneId: string, app: RunningApp): void {
    console.warn(`Switching to scene for app: ${app.exe}`)
    this.onSceneSwitchCallbacks.forEach(callback => {
      try {
        callback(sceneId, app.exe)
      } catch (error) {
        console.error('Error in scene switch callback:', error)
      }
    })
  }

  private isCursor(app: RunningApp): boolean {
    return exeKey(app.exe) === 'cursor'
  }

  /** A live PID still identifies the CLI before the first hook after a restart. */
  private async resolveScene(app: RunningApp, appScene: string): Promise<string> {
    const claude = this.claudeSceneId?.()
    if (!claude) return appScene
    try {
      const { sessions } = await fetchAgentSessions('claude')
      const active = sessions.some(sess =>
        appMatchesExe(app, sess.host) &&
        ((sess.state == null && sess.pid > 0) || sess.state === 'working' || sess.state === 'permission' ||
          (sess.state === 'ready' && sess.prompted === true)))
      return active ? claude : appScene
    } catch {
      return this.lastEmitted ?? appScene
    }
  }

  private startAgentWatch(app: RunningApp, appScene: string): void {
    this.stopAgentWatch()
    this.agentApp = app
    this.lastEmitted = null
    // Schedule from completion so a slow host scan cannot race the next one.
    const poll = async () => {
      const sceneId = await this.resolveScene(app, appScene)
      if (this.agentApp !== app || !this.enabled) return
      if (sceneId && sceneId !== this.lastEmitted) this.emitSwitch(sceneId, app)
      this.lastEmitted = sceneId
      this.agentTimer = setTimeout(poll, AGENT_POLL_MS)
    }
    void poll()
  }

  private stopAgentWatch(): void {
    if (this.agentTimer) clearTimeout(this.agentTimer)
    this.agentTimer = null
    this.agentApp = null
  }

  /**
   * Manually check and switch scene based on current app
   */
  async checkAndSwitch(): Promise<void> {
    const revision = ++this.focusRevision
    const currentApp = await appMonitorService.getCurrentActiveApp()
    if (currentApp && this.focusRevision === revision) {
      this.handleAppChange(currentApp)
    }
  }

  /**
   * The enabled, scene-linked integration a foreground app belongs to.
   */
  private integrationForApp(app: RunningApp): AppIntegration | undefined {
    const key = exeKey(app.exe)
    const linked = (exe: string) => this.appIntegrations.find(i => exeKey(i.appExe) === exe && i.sceneId)
    const direct = this.appIntegrations.find(i => i.sceneId && appMatchesExe(app, i.appExe, i.appName))
    // Some desktop builds expose both modes through the same host. On
    // ambiguous windows keep the user's last choice for this profile.
    if (key === 'chatgpt' || key === 'codex' || app.bundle_id === 'com.openai.codex') {
      if (app.view_id) {
        const mode = linked(app.view_id)
        // Never send a known chat view to a coding scene, or vice versa.
        return mode?.enabled ? mode : undefined
      }
      if (app.bundle_id === 'com.openai.codex' || key === 'chatgpt') {
        const chat = linked('chatgpt')
        const code = linked('codex')
        const last = [chat, code].find(i => i?.enabled && i.sceneId === this.lastDesktopScene)
        if (last) return last
        if (!direct && app.bundle_id === 'com.openai.codex' && code?.enabled) return code
      }
    }
    const match = direct ?? (key === 'claude' ? linked('claudecowork') : undefined)
    return match?.enabled ? match : undefined
  }

  /**
   * Find scene ID for an app
   */
  findSceneForApp(appExe: string): string | null {
    const key = exeKey(appExe)
    const integration = this.appIntegrations.find(
      int => int.enabled && int.sceneId && exeKey(int.appExe) === key && key !== ''
    )

    return integration?.sceneId || null
  }
}

// Export singleton instance
export const autoSceneSwitcher = new AutoSceneSwitcher()

export default autoSceneSwitcher

