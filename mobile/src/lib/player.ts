import { useSyncExternalStore } from 'react'
import { AppState, Linking } from 'react-native'
import { shuffled } from '../../../shared/tracks'
import type { Api } from '../../../shared/spotify'
import type { MusicSource, Track } from '../../../shared/types'

import { prefs } from './prefs'

export interface PlayerState {
  queue: Track[]
  index: number
  playing: boolean
  position: number
  duration: number
  device: string | null
  shuffle: boolean
}

interface Device {
  id: string | null
  name: string
  type: string
  is_active: boolean
  is_restricted: boolean
}

interface Playback {
  is_playing: boolean
  progress_ms: number | null
  device: Device
  item: { id: string | null; name: string; duration_ms: number; linked_from?: { id: string } } | null
}

const QUEUE_LIMIT = 100
const TICK_MS = 500
const POLL_MS = 10_000

export function createPlayer(api: Api, notify: (text: string) => void) {
  let state: PlayerState = { queue: [], index: 0, playing: false, position: 0, duration: 0, device: null, shuffle: prefs.get('shuffle') === 'on' }
  let mode: MusicSource['kind'] | null = null
  let ticker: ReturnType<typeof setInterval> | undefined
  let pollTimer: ReturnType<typeof setTimeout> | undefined
  let lastPoll = 0
  let commandAt = 0
  let ordered: Track[] = []
  let stale = false
  let waiting: { queue: Track[]; index: number } | null = null
  const listeners = new Set<() => void>()

  const set = (patch: Partial<PlayerState>) => {
    state = { ...state, ...patch }
    listeners.forEach((l) => l())
  }

  const jump = (index: number) => {
    const track = state.queue[index]
    if (!track) return set({ playing: false, position: 0 })
    set({ index, position: 0, duration: track.durationMs, playing: true })
  }

  const poll = async () => {
    clearTimeout(pollTimer)
    if (mode !== 'spotify' || state.queue.length === 0) return
    lastPoll = Date.now()
    const asked = lastPoll
    try {
      const now = await api<Playback | null>('/me/player')
      if (commandAt > asked || mode !== 'spotify') return
      if (!now?.item) return set({ playing: false })
      const { item } = now
      const index = state.queue.findIndex((t) => t.id === item.id || t.id === item.linked_from?.id)
      const near = state.queue[state.index]
      const relinked = index < 0 && near?.name === item.name && Math.abs(near.durationMs - item.duration_ms) < 3000
      if (index < 0 && !relinked) return set({ playing: false })
      set({
        index: relinked ? state.index : index,
        playing: now.is_playing,
        position: now.progress_ms ?? 0,
        duration: item.duration_ms,
        device: now.device.name,
      })
    } catch {
      set({ playing: false })
    }
  }

  const pollSoon = () => {
    clearTimeout(pollTimer)
    pollTimer = setTimeout(() => void poll(), 900)
  }

  const command = async (path: string, method: 'PUT' | 'POST', undo: Partial<PlayerState>) => {
    commandAt = Date.now()
    try {
      await api(path, { method })
      pollSoon()
    } catch (error) {
      set(undo)
      notify((error as Error).message)
    }
  }

  const playOnDevice = async (queue: Track[], index: number, position = 0): Promise<boolean> => {
    const { devices } = await api<{ devices: Device[] }>('/me/player/devices')
    const usable = devices.filter((d) => d.id && !d.is_restricted)
    const device = usable.find((d) => d.is_active) ?? usable.find((d) => d.type === 'Smartphone') ?? usable[0]
    if (!device) return false
    commandAt = Date.now()
    await api(`/me/player/play?device_id=${device.id}`, {
      method: 'PUT',
      body: JSON.stringify({ uris: queue.map((t) => t.uri), offset: { position: index }, position_ms: Math.round(position) }),
    })
    stale = false
    set({ device: device.name })
    jump(index)
    set({ position })
    pollSoon()
    return true
  }

  const restart = async (index: number, position = 0) => {
    jump(index)
    set({ position })
    try {
      if (await playOnDevice(state.queue, index, position)) return
      set({ playing: false })
      notify('Open Spotify, then press play here again.')
    } catch (error) {
      set({ playing: false })
      notify((error as Error).message)
    }
  }

  const mixed = (current: Track, pool: Track[]) => [current, ...shuffled(pool.filter((t) => t.id !== current.id)).slice(0, QUEUE_LIMIT - 1)]

  const inOrder = (current: Track) => {
    const found = Math.max(0, ordered.findIndex((t) => t.id === current.id))
    const from = Math.min(found, Math.max(0, ordered.length - QUEUE_LIMIT))
    return { queue: ordered.slice(from, from + QUEUE_LIMIT), index: found - from }
  }

  AppState.addEventListener('change', (next) => {
    if (next !== 'active' || mode !== 'spotify') return
    if (!waiting) return void poll()
    const { queue, index } = waiting
    waiting = null
    playOnDevice(queue, index)
      .then((started) => {
        if (!started) notify("Couldn't find Spotify on this phone. Open Spotify, then press play here again.")
      })
      .catch((error: Error) => notify(error.message))
  })

  const player = {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },

    setMode(next: MusicSource['kind'] | null) {
      mode = next
      waiting = null
      clearInterval(ticker)
      set({ queue: [], index: 0, playing: false, position: 0, device: null })
      if (!next) return
      ticker = setInterval(() => {
        if (!state.playing || AppState.currentState === 'background') return
        const position = state.position + TICK_MS
        if (position < state.duration) set({ position })
        if (mode === 'spotify' && Date.now() - lastPoll > (position < state.duration ? POLL_MS : 1500)) void poll()
      }, TICK_MS)
    },

    async play(tracks: Track[], start?: number) {
      const playable = tracks.filter((t) => t.uri)
      const chosen = start === undefined ? playable[state.shuffle ? Math.floor(Math.random() * playable.length) : 0] : tracks[start]
      if (!chosen?.uri) return notify('Spotify has no playable link for that song.')
      ordered = playable
      const { queue, index } = state.shuffle ? { queue: mixed(chosen, playable), index: 0 } : inOrder(chosen)
      set({ queue, index, position: 0, duration: queue[index]!.durationMs })
      try {
        if (await playOnDevice(queue, index)) return
        waiting = { queue, index }
        await Linking.openURL('spotify:')
        notify('Opening Spotify. Come back here and your music will start.')
      } catch (error) {
        waiting = null
        set({ playing: false })
        notify((error as Error).message || 'Install the Spotify app on this phone to play music.')
      }
    },

    toggleShuffle() {
      const shuffle = !state.shuffle
      prefs.set('shuffle', shuffle ? 'on' : 'off')
      set({ shuffle })
      notify(shuffle ? 'Shuffle is on. Shake your phone when you want a different song.' : 'Shuffle is off.')
      const current = state.queue[state.index]
      if (!current || state.queue.length < 2) return
      set(shuffle ? { queue: mixed(current, ordered), index: 0 } : inOrder(current))
      stale = true
      if (state.playing) void restart(state.index, state.position)
    },

    toggle() {
      const { playing } = state
      if (!playing && stale) return void restart(state.index, state.position)
      set({ playing: !playing })
      void command(playing ? '/me/player/pause' : '/me/player/play', 'PUT', { playing })
    },

    next() {
      const { index, queue, shuffle } = state
      const current = queue[index]
      if (shuffle && current && queue.length > 1 && index === queue.length - 1) {
        const [, ...rest] = mixed(current, ordered)
        set({ queue: [...rest, current] })
        return void restart(0)
      }
      if (stale && index < queue.length - 1) return void restart(index + 1)
      jump(index + 1)
      void command('/me/player/next', 'POST', { index })
    },

    previous() {
      if (state.position > 3000 || state.index === 0) return player.seek(0)
      const { index } = state
      if (stale) return void restart(index - 1)
      jump(index - 1)
      void command('/me/player/previous', 'POST', { index })
    },

    seek(target: number) {
      const before = state.position
      const position = Math.round(Math.min(state.duration, Math.max(0, target)))
      set({ position })
      void command(`/me/player/seek?position_ms=${position}`, 'PUT', { position: before })
    },
  }
  return player
}

export type Player = ReturnType<typeof createPlayer>

export const makeUsePlayer =
  (player: Player) =>
  <T>(select: (state: PlayerState) => T): T =>
    useSyncExternalStore(
      player.subscribe,
      () => select(player.getState()),
      () => select(player.getState()),
    )
