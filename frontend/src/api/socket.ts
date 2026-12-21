import { io, type Socket } from 'socket.io-client'
import type { ActionResult } from '@/types'
import { getAuthToken, onAuthTokenChanged, probeAuth } from '@/services/auth'
import { connection, markConnected, markDisconnected } from '@/services/connection'
import { resolveSocketUrl } from '@/utils/socketUrl'

type SocketListener = (...args: any[]) => void

class SocketClient {
  private socket: Socket | null = null
  private actionCallbacks: Map<number, {
    resolve: (result: ActionResult) => void
    reject: (error: Error) => void
    timeout: ReturnType<typeof setTimeout>
  }> = new Map()
  private actionIdCounter = 0
  // Every registered listener, kept for the client's lifetime so a socket that
  // is replaced (reconnect() on a token change, a manual refresh) is re-wired.
  private listeners: Array<{ event: string; callback: SocketListener }> = []
  private lastAuthProbe = 0

  connect() {
    if (this.socket) return

    // The socket lives on the backend port, not necessarily the page's origin:
    // dev serves the app from Vite (:5173/:4444) while the API stays on the
    // backend. Deriving the host from location.hostname is what makes a second
    // device work — a phone loading http://192.168.1.100:5000 must dial that
    // same LAN address, not 127.0.0.1 (which would be the phone itself).
    const url = resolveSocketUrl({
      wsUrl: import.meta.env.VITE_WS_URL,
      backendPort: import.meta.env.VITE_BACKEND_PORT,
      isDev: import.meta.env.DEV,
      location: window.location
    })

    this.socket = io(url, {
      transports: ['websocket', 'polling'],
      // Bearer token at handshake when the deck requires auth (DL-126).
      // Callback form so a reconnect always reads the freshest token.
      auth: (cb) => cb({ token: getAuthToken() })
    })

    for (const { event, callback } of this.listeners) {
      this.socket.on(event, callback)
    }

    this.socket.on('connect', markConnected)

    this.socket.on('connected', (data) => {
      console.log('Connected to VDock server:', data.message)
    })

    this.socket.on('action_result', (result: ActionResult & { request_id?: number }) => {
      // Match the result to the action that produced it. Resolving by the
      // latest issued id meant that with two actions in flight the first
      // result settled the second one's promise and the second was dropped.
      const { request_id: requestId, ...actionResult } = result
      if (requestId === undefined) return

      const pending = this.actionCallbacks.get(requestId)
      if (!pending) return

      clearTimeout(pending.timeout)
      this.actionCallbacks.delete(requestId)
      pending.resolve(actionResult as ActionResult)
    })

    this.socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error)
      markDisconnected()
      // A rejected handshake may mean the token expired — re-probe so the
      // lock screen appears instead of retrying forever. Throttled: socket.io
      // retries fast and this is a real request per error.
      const now = Date.now()
      if (now - this.lastAuthProbe > 5000) {
        this.lastAuthProbe = now
        void probeAuth()
      }
    })

    this.socket.on('disconnect', (reason: string) => {
      console.log('Disconnected from VDock server')
      // A deliberate disconnect (token change, manual refresh) is followed by
      // an immediate reconnect; only a dropped link is worth a banner.
      if (reason === 'io client disconnect') connection.live = false
      else markDisconnected()
    })

    this.socket.on('toggle_fullscreen', (data) => {
      console.log('Fullscreen toggle requested:', data)
      this.toggleFullscreen()
    })
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect()
      this.socket = null
    }
  }

  reconnect() {
    this.disconnect()
    this.connect()
  }

  /** Dial now instead of waiting out socket.io's back-off (phone just woke up). */
  ensureConnected() {
    if (!this.socket) {
      this.connect()
      return
    }
    if (!this.socket.connected) this.socket.connect()
  }

  isConnected(): boolean {
    return this.socket?.connected || false
  }

  executeAction(action: any): Promise<ActionResult> {
    return new Promise((resolve, reject) => {
      if (!this.socket || !this.socket.connected) {
        reject(new Error('Socket not connected'))
        return
      }

      const actionId = this.actionIdCounter++

      // Timeout after 30 seconds
      const timeout = setTimeout(() => {
        if (this.actionCallbacks.has(actionId)) {
          this.actionCallbacks.delete(actionId)
          reject(new Error('Action execution timeout'))
        }
      }, 30000)

      this.actionCallbacks.set(actionId, { resolve, reject, timeout })

      // Send action, tagged so the server can echo the id back
      this.socket.emit('execute_action', { action, request_id: actionId })
    })
  }

  broadcastSettingsChange(settings: Record<string, unknown>) {
    if (this.socket?.connected) {
      this.socket.emit('user_settings_changed', { settings })
    }
  }

  /** Tell other open decks this profile was saved so they re-fetch it. */
  emitProfileChanged(id: string) {
    if (this.socket?.connected) {
      this.socket.emit('profile_changed', { id })
    }
  }

  sendUiCommand(command: string) {
    if (this.socket?.connected) {
      this.socket.emit('ui_command', { command })
    }
  }

  on(event: string, callback: SocketListener) {
    this.listeners.push({ event, callback })
    this.socket?.on(event, callback)
  }

  off(event: string, callback?: SocketListener) {
    this.socket?.off(event, callback)
    this.listeners = this.listeners.filter(
      (listener) => !(listener.event === event && (!callback || listener.callback === callback))
    )
  }

  toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        // Enter fullscreen
        document.documentElement.requestFullscreen()
      } else {
        // Exit fullscreen
        document.exitFullscreen()
      }
    } catch (error) {
      console.error('Failed to toggle fullscreen:', error)
    }
  }
}

const socketClient = new SocketClient()

// A token set/clear must reach the next handshake — reconnect carries it.
onAuthTokenChanged(() => socketClient.reconnect())

export default socketClient

