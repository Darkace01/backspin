import { useSyncExternalStore } from 'react'
import { accessToken } from './auth'
import { api } from './client'
import type { Track } from '../../shared/types'

interface SdkState {
  paused: boolean
  position: number
  duration: number
  track_window: { current_track: { id: string | null; name: string; linked_from?: { id: string | null } } | null }
}

interface SdkPlayer {
  connect(): Promise<boolean>
  disconnect(): void
  togglePlay(): Promise<void>
  pause(): Promise<void>
  seek(ms: number): Promise<void>
  nextTrack(): Promise<void>
  previousTrack(): Promise<void>
  activateElement(): Promise<void>
  addListener(event: string, handler: (payload: never) => void): void
}

declare global {
  interface Window {
    onSpotifyWebPlaybackSDKReady?: () => void
    Spotify?: {
      Player: new (options: { name: string; volume: number; getOAuthToken: (cb: (t: string) => void) => void }) => SdkPlayer
    }
  }
}

export interface PlayerState {
  mode: 'demo' | 'sdk' | 'embed'
  queue: Track[]
  index: number
  playing: boolean
  position: number
  duration: number
  error: string | null
}

const QUEUE_LIMIT = 100
let state: PlayerState = { mode: 'demo', queue: [], index: 0, playing: false, position: 0, duration: 0, error: null }
const listeners = new Set<() => void>()
let sdk: SdkPlayer | null = null
let deviceId: string | null = null
let ticker: number | undefined

function set(patch: Partial<PlayerState>) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

export const usePlayer = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
  )

function tick() {
  window.clearInterval(ticker)
  ticker = window.setInterval(() => {
    if (!state.playing || state.mode === 'embed') return
    const position = state.position + 500
    if (position < state.duration) return set({ position })
    if (state.mode === 'demo') player.next()
  }, 500)
}

function jump(index: number) {
  const track = state.queue[index]
  if (!track) return set({ playing: false, position: 0 })
  set({ index, position: 0, duration: track.durationMs, playing: true })
}

function fail(message: string) {
  set({ error: message, playing: false })
}

export const player = {
  startDemo() {
    player.stop()
    set({ mode: 'demo' })
    tick()
  },

  startSpotify() {
    set({ mode: 'embed' })
    tick()
    if (sdk) return
    window.onSpotifyWebPlaybackSDKReady = () => {
      if (!window.Spotify) return
      sdk = new window.Spotify.Player({
        name: 'Backspin',
        volume: 0.7,
        getOAuthToken: (callback) => void accessToken().then(callback, (e: Error) => fail(e.message)),
      })
      sdk.addListener('ready', (({ device_id }: { device_id: string }) => {
        deviceId = device_id
        set({ mode: 'sdk' })
      }) as never)
      sdk.addListener('not_ready', (() => {
        deviceId = null
        set({ mode: 'embed' })
      }) as never)
      sdk.addListener('player_state_changed', ((now: SdkState | null) => {
        if (!now || state.mode !== 'sdk') return
        const current = now.track_window.current_track
        const index = state.queue.findIndex((t) => t.id === current?.id || t.id === current?.linked_from?.id)
        const byName = index >= 0 ? index : state.queue.findIndex((t) => t.name === current?.name)
        set({
          index: byName >= 0 ? byName : state.index,
          playing: !now.paused,
          position: now.position,
          duration: now.duration,
        })
      }) as never)
      for (const event of ['initialization_error', 'authentication_error', 'account_error']) {
        sdk.addListener(event, (() => set({ mode: 'embed' })) as never)
      }
      void sdk.connect()
    }
    const script = document.createElement('script')
    script.src = 'https://sdk.scdn.co/spotify-player.js'
    document.body.append(script)
  },

  async play(tracks: Track[], start = 0) {
    const chosen = tracks[start]
    const playable = tracks.filter((t) => t.uri)
    const found = chosen ? playable.indexOf(chosen) : -1
    if (found < 0) return fail('Spotify has no playable link for that song.')
    const from = Math.min(found, Math.max(0, playable.length - QUEUE_LIMIT))
    const queue = playable.slice(from, from + QUEUE_LIMIT)
    const index = found - from
    set({ queue, error: null })
    if (state.mode !== 'sdk') return jump(index)
    try {
      void sdk?.activateElement()
      await api(`/me/player/play?device_id=${deviceId}`, {
        method: 'PUT',
        body: JSON.stringify({ uris: queue.map((t) => t.uri), offset: { position: index } }),
      })
      jump(index)
    } catch (e) {
      fail((e as Error).message)
    }
  },

  toggle() {
    if (state.mode === 'sdk') return void sdk?.togglePlay()
    set({ playing: !state.playing })
  },

  next() {
    if (state.mode === 'sdk') return void sdk?.nextTrack()
    jump(state.index + 1)
  },

  previous() {
    if (state.mode === 'sdk') return void sdk?.previousTrack()
    jump(state.position > 3000 ? state.index : Math.max(0, state.index - 1))
  },

  seek(position: number) {
    if (state.mode === 'sdk') void sdk?.seek(position)
    set({ position })
  },

  dismissError() {
    set({ error: null })
  },

  stop() {
    void sdk?.pause()
    set({ queue: [], index: 0, playing: false, position: 0, error: null })
  },

  disconnect() {
    player.stop()
    sdk?.disconnect()
    sdk = null
    deviceId = null
  },
}
