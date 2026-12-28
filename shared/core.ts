import { mergePlays, parseHistoryFile } from './history'
import type { Hemisphere } from './seasons'
import { SignInNeeded } from './spotify'
import { playCounts } from './stats'
import { dedupe } from './tracks'
import type { ArtistCatalogue, Coverage, LikedTrack, MusicSource, Play, Track } from './types'

const HYDRATE_LIMIT = 40

export interface Storage {
  loadAll(): Promise<{ liked: LikedTrack[]; plays: Play[]; tracks: Track[]; coverage: Coverage[]; mixtape: Track[] }>
  saveLiked(liked: LikedTrack[]): Promise<void>
  savePlays(plays: Play[]): Promise<void>
  addPlays(plays: Play[]): Promise<void>
  saveTracks(tracks: Track[]): Promise<void>
  saveSetting(key: 'coverage' | 'mixtape', value: unknown): Promise<void>
  loadCatalogue(id: string): Promise<ArtistCatalogue | undefined>
  saveCatalogue(catalogue: ArtistCatalogue): Promise<void>
  eraseEverything(): Promise<void>
}

export interface Platform {
  spotify: MusicSource
  demo?: MusicSource
  storage: Storage
  hemisphere: Hemisphere
  saveHemisphere(value: Hemisphere): void
  signOut(): void | Promise<void>
  onSourceChange(kind: MusicSource['kind'] | null): void
}

export interface Toast {
  text: string
  link?: string
  action?: { label: string; run: () => void }
}

export interface HistoryFile {
  name: string
  text(): Promise<string>
}

export interface CoreState {
  source: MusicSource | null
  name: string
  busy: string | null
  liked: LikedTrack[]
  likedIds: Set<string>
  plays: Play[]
  counts: Map<string, number>
  tracks: Map<string, Track>
  mixtape: Track[]
  hemisphere: Hemisphere
  toast: Toast | null
}

const SYNC_EVERY = 10 * 60_000
const plural = (n: number, one: string, many: string) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`

const blank = () => ({
  name: '',
  busy: null,
  liked: [],
  likedIds: new Set<string>(),
  plays: [],
  counts: new Map<string, number>(),
  tracks: new Map<string, Track>(),
  mixtape: [],
})

export type Core = ReturnType<typeof createCore>

export function createCore(platform: Platform) {
  const { storage } = platform
  let state: CoreState = { source: null, hemisphere: platform.hemisphere, toast: null, ...blank() }
  let coverage: Coverage[] = []
  let requested = new Set<string>()
  let session = 0
  let syncTimer: ReturnType<typeof setInterval> | undefined
  let toastTimer: ReturnType<typeof setTimeout> | undefined
  const listeners = new Set<() => void>()

  const set = (patch: Partial<CoreState>) => {
    state = { ...state, ...patch }
    listeners.forEach((listener) => listener())
  }
  const persistent = () => state.source?.kind === 'spotify'

  const notify = (toast: Toast | null) => {
    clearTimeout(toastTimer)
    set({ toast })
    if (toast) toastTimer = setTimeout(() => set({ toast: null }), toast.link || toast.action ? 12_000 : 6_000)
  }

  const setLiked = (liked: LikedTrack[]) => {
    const tracks = new Map(state.tracks)
    for (const { track } of liked) tracks.set(track.id, track)
    set({ liked, likedIds: new Set(liked.map((l) => l.track.id)), tracks })
  }

  const setPlays = (plays: Play[]) => set({ plays, counts: playCounts(plays) })

  const useSource = (source: MusicSource | null) => {
    session += 1
    clearInterval(syncTimer)
    coverage = []
    requested = new Set()
    set({ ...blank(), source })
    platform.onSourceChange(source?.kind ?? null)
  }

  const fail = (error: unknown) => {
    if (error instanceof SignInNeeded) useSource(null)
    notify({ text: error instanceof Error ? error.message : 'Something went wrong. Try again.' })
  }

  const remember = (found: Track[]) => {
    if (found.length === 0) return
    const tracks = new Map(state.tracks)
    for (const track of found) tracks.set(track.id, track)
    set({ tracks })
    if (persistent()) void storage.saveTracks(found).catch(fail)
  }

  const syncRecent = async (source: MusicSource, id: number) => {
    const recent = await source.recentPlays()
    if (id !== session) return
    const merged = mergePlays(state.plays, recent.plays, coverage)
    setPlays(merged)
    remember(recent.tracks)
    if (source.kind === 'spotify') {
      const kept = new Set(merged.map((p) => p.id))
      await storage.addPlays(recent.plays.filter((p) => kept.has(p.id)))
    }
  }

  const sync = async () => {
    const { source } = state
    const id = session
    if (!source) return
    try {
      set({ busy: 'Checking your recent plays' })
      await syncRecent(source, id)
      if (id !== session) return
      set({ busy: 'Checking your liked songs' })
      const latest = await source.liked(state.liked, (done, total) => {
        if (id === session) set({ busy: `Reading liked songs: ${done.toLocaleString('en')} of ${total.toLocaleString('en')}` })
      })
      if (id !== session) return
      setLiked(latest)
      if (source.kind === 'spotify') await storage.saveLiked(latest)
    } catch (error) {
      if (id === session) fail(error)
    } finally {
      if (id === session) set({ busy: null })
    }
  }

  const start = async (source: MusicSource) => {
    useSource(source)
    const id = session
    syncTimer = setInterval(() => void syncRecent(source, id).catch(() => undefined), SYNC_EVERY)
    try {
      if (source.kind === 'spotify') {
        const stored = await storage.loadAll()
        if (id !== session) return
        coverage = stored.coverage
        set({ tracks: new Map(stored.tracks.map((t) => [t.id, t])), mixtape: stored.mixtape })
        setLiked(stored.liked)
        setPlays(stored.plays)
      }
      const name = await source.profileName()
      if (id !== session) return
      set({ name })
      await sync()
    } catch (error) {
      if (id === session) fail(error)
    }
  }

  const setMixtape = (mixtape: Track[]) => {
    set({ mixtape })
    if (persistent()) void storage.saveSetting('mixtape', mixtape).catch(fail)
  }

  const actions = {
    notify,
    fail,
    sync,
    remember,
    setMixtape,
    startDemo: async () => {
      if (platform.demo) await start(platform.demo)
    },
    startSpotify: () => start(platform.spotify),

    async disconnect() {
      const real = persistent()
      useSource(null)
      if (!real) return
      await platform.signOut()
      await storage.eraseEverything()
    },

    setHemisphere(hemisphere: Hemisphere) {
      platform.saveHemisphere(hemisphere)
      set({ hemisphere })
    },

    async toggleLike(track: Track) {
      const { source, liked: before } = state
      if (!source) return
      const isLiked = state.likedIds.has(track.id)
      setLiked(isLiked ? before.filter((l) => l.track.id !== track.id) : [{ track, addedAt: Date.now() }, ...before])
      try {
        await source.setLiked(track, !isLiked)
        if (source.kind === 'spotify') await storage.saveLiked(state.liked)
      } catch (error) {
        setLiked(before)
        fail(error)
      }
    },

    addToMixtape(added: Track[]) {
      const next = dedupe([...state.mixtape, ...added.filter((t) => t.uri)])
      const count = next.length - state.mixtape.length
      setMixtape(next)
      notify({ text: count === 0 ? 'Already on your mixtape.' : `Added ${plural(count, 'song', 'songs')} to your mixtape.` })
    },

    async savePlaylist(name: string, description: string, tracks: Track[]): Promise<boolean> {
      if (!state.source) return false
      try {
        const link = await state.source.createPlaylist(name, description, tracks)
        notify(
          link
            ? { text: `Saved "${name}" to Spotify.`, link }
            : { text: 'This is the demo, so nothing was sent to Spotify. Connect your account to save playlists.' },
        )
        return true
      } catch (error) {
        fail(error)
        return false
      }
    },

    async importHistory(files: HistoryFile[]) {
      set({ busy: 'Reading your history' })
      try {
        const incoming: Play[] = []
        const ranges: Coverage[] = []
        let unreadable = 0
        for (const file of files) {
          try {
            const parsed = parseHistoryFile(await file.text())
            for (const play of parsed.plays) incoming.push(play)
            if (parsed.coverage) ranges.push(parsed.coverage)
            else unreadable += 1
          } catch {
            unreadable += 1
          }
        }
        if (incoming.length === 0) {
          notify({ text: 'No songs found in those files. Choose the JSON files whose names start with "Streaming_History_Audio".' })
          return
        }
        const before = state.plays.length
        coverage = [...coverage, ...ranges]
        const merged = mergePlays(state.plays, incoming, coverage)
        setPlays(merged)
        if (persistent()) {
          await storage.savePlays(merged)
          await storage.saveSetting('coverage', coverage)
        }
        const added = plural(Math.max(0, merged.length - before), 'play', 'plays')
        notify({
          text: `Added ${added}.${unreadable ? ` Skipped ${plural(unreadable, 'file', 'files')} with no songs in them.` : ''}`,
        })
      } catch (error) {
        fail(error)
      } finally {
        set({ busy: null })
      }
    },

    async hydrate(ids: string[]) {
      const { source, tracks } = state
      if (!source) return
      const missing = [...new Set(ids)].filter((id) => id && !tracks.has(id) && !requested.has(id))
      const wanted = missing.slice(0, HYDRATE_LIMIT)
      if (wanted.length === 0) return
      wanted.forEach((id) => requested.add(id))
      try {
        remember(await source.tracksById(wanted))
      } catch (error) {
        wanted.forEach((id) => requested.delete(id))
        fail(error)
      }
    },

    async loadCatalogue(id: string) {
      return persistent() ? storage.loadCatalogue(id).catch(() => undefined) : undefined
    },

    async saveCatalogue(catalogue: ArtistCatalogue) {
      if (persistent()) await storage.saveCatalogue(catalogue)
    },
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    actions,
  }
}
