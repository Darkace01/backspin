import { matchRelease } from './seasons'
import { dedupe, roleOf } from './tracks'
import type { ArtistCatalogue, CatalogueQuery, LikedTrack, MusicSource, Play, Track } from './types'

const API = 'https://api.spotify.com/v1'
const SEARCH_PAGE = 10
const SEARCH_CEILING = 1000
const SEARCH_CALLS = 6
const SEARCH_TARGET = 30
const ALBUM_PAGE = 10
const RELEASES_PER_LOAD = 20
const AT_ONCE = 4

interface ApiAlbum {
  id: string
  name: string
  release_date?: string
  images?: { url: string; width?: number | null }[]
}

interface ApiTrack {
  id: string | null
  uri: string
  name: string
  type?: string
  artists: { id: string; name: string }[]
  album: ApiAlbum
  duration_ms: number
  explicit: boolean
}

interface Paging<T> {
  items: T[]
  next: string | null
  total: number
}

export class SignInNeeded extends Error {
  constructor() {
    super('Your Spotify sign-in has expired. Connect again to carry on.')
  }
}

export type TokenProvider = (force?: boolean) => Promise<string>
export type Api = <T>(path: string, init?: RequestInit) => Promise<T>

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export const createApi = (accessToken: TokenProvider): Api => async <T>(path: string, init: RequestInit = {}): Promise<T> => {
  const url = path.startsWith('https://') ? path : `${API}${path}`
  let refreshed = false
  for (let attempt = 0; ; attempt += 1) {
    const headers = {
      Authorization: `Bearer ${await accessToken()}`,
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    }
    const response = await fetch(url, { ...init, headers }).catch(() => {
      throw new Error("Couldn't reach Spotify. Check your internet connection and try again.")
    })
    if (response.ok) {
      const text = await response.text()
      if (!text) return null as T
      try {
        return JSON.parse(text) as T
      } catch {
        if ((init.method ?? 'GET') !== 'GET') return null as T
        throw new Error('Spotify sent back something unexpected. Try again.')
      }
    }
    if (response.status === 401) {
      if (refreshed) throw new SignInNeeded()
      refreshed = true
      await accessToken(true)
      continue
    }
    const detail = await response.text().catch(() => '')
    if (response.status === 429) {
      if (detail.includes('QUOTA_EXCEEDED')) {
        throw new Error("You've used up Spotify's request allowance for now. Try again later.")
      }
      const seconds = Number(response.headers.get('Retry-After') ?? 2)
      if (attempt < 3 && seconds <= 15) {
        await wait(seconds * 1000)
        continue
      }
      throw new Error('Spotify is asking us to slow down. Wait a minute and try again.')
    }
    if (response.status === 403) {
      throw new Error('Spotify refused this request. Check that your account is added to the app and has Premium.')
    }
    if (response.status >= 500 && attempt < 2 && (init.method ?? 'GET') === 'GET') {
      await wait(500 * (attempt + 1))
      continue
    }
    throw new Error(`Spotify returned an error (${response.status}).`)
  }
}

function toTrack(raw: Omit<ApiTrack, 'album'>, album: ApiAlbum): Track | null {
  if (!raw.id || (raw.type && raw.type !== 'track')) return null
  const images = album.images ?? []
  return {
    id: raw.id,
    uri: raw.uri,
    name: raw.name,
    artists: raw.artists.map(({ id, name }) => ({ id, name })),
    album: { id: album.id, name: album.name, image: (images[1] ?? images[0])?.url },
    releaseDate: album.release_date ?? '',
    durationMs: raw.duration_ms,
    explicit: raw.explicit,
  }
}

const present = <T>(value: T | null | undefined): value is T => value != null

export function searchText({ year, genre, text }: Pick<CatalogueQuery, 'year' | 'genre' | 'text'>): string {
  return [text.trim(), `year:${year}`, genre ? `genre:"${genre}"` : ''].filter(Boolean).join(' ')
}

export const createSpotifySource = (api: Api): MusicSource => ({
  kind: 'spotify',

  async profileName() {
    const me = await api<{ display_name?: string | null; id: string }>('/me')
    return me.display_name || me.id
  },

  async searchCatalogue(query, start) {
    const tracks: Track[] = []
    let undated = 0
    let offset = start
    let more = true
    for (let call = 0; call < SEARCH_CALLS && more && tracks.length < SEARCH_TARGET; call += 1) {
      const { tracks: page } = await api<{ tracks: Paging<ApiTrack> }>(
        `/search?${new URLSearchParams({
          q: searchText(query),
          type: 'track',
          limit: String(SEARCH_PAGE),
          offset: String(offset),
        })}`,
      )
      offset += SEARCH_PAGE
      more = page.next !== null && offset + SEARCH_PAGE <= SEARCH_CEILING
      for (const raw of page.items.filter(present)) {
        const track = toTrack(raw, raw.album)
        if (!track) continue
        const match = matchRelease(track.releaseDate, query.year, query.season, query.hemisphere)
        if (match === 'yes') tracks.push(track)
        if (match === 'undated') undated += 1
      }
    }
    return { tracks: dedupe(tracks), next: more ? offset : null, undated }
  },

  async liked(known, onProgress) {
    const knownIds = new Set(known.map((l) => l.track.id))
    const fresh = new Map<string, LikedTrack>()
    let next: string | null = '/me/tracks?limit=50'
    while (next) {
      const page: Paging<{ added_at: string; track: ApiTrack | null }> = await api(next)
      let unseen = 0
      for (const item of page.items) {
        const track = item.track && toTrack(item.track, item.track.album)
        if (!track) continue
        if (!knownIds.has(track.id)) unseen += 1
        fresh.set(track.id, { track, addedAt: Date.parse(item.added_at) })
      }
      const combined = new Map([...known.map((l) => [l.track.id, l] as const), ...fresh])
      if (unseen === 0 && combined.size === page.total) {
        return [...combined.values()].sort((a, b) => b.addedAt - a.addedAt)
      }
      onProgress(Math.min(fresh.size, page.total), page.total)
      next = page.next
    }
    return [...fresh.values()]
  },

  async recentPlays() {
    const page = await api<{ items: { played_at: string; track: ApiTrack }[] }>('/me/player/recently-played?limit=50')
    const tracks: Track[] = []
    const plays: Play[] = []
    for (const item of page.items) {
      const track = toTrack(item.track, item.track.album)
      if (!track) continue
      const at = Date.parse(item.played_at)
      tracks.push(track)
      plays.push({
        id: `${at}:${track.id}`,
        trackId: track.id,
        name: track.name,
        artist: track.artists[0]?.name ?? 'Unknown artist',
        album: track.album.name,
        at,
        ms: track.durationMs,
        skipped: false,
        origin: 'spotify',
      })
    }
    return { plays, tracks }
  },

  async tracksById(ids) {
    const found: Track[] = []
    for (let i = 0; i < ids.length; i += AT_ONCE) {
      try {
        const batch = await Promise.all(ids.slice(i, i + AT_ONCE).map((id) => api<ApiTrack | null>(`/tracks/${id}`)))
        found.push(...batch.filter(present).map((t) => toTrack(t, t.album)).filter(present))
      } catch (error) {
        if (found.length === 0) throw error
        break
      }
    }
    return found
  },

  async artistImage(artistId) {
    const artist = await api<{ images?: { url: string }[] } | null>(`/artists/${artistId}`)
    return artist?.images?.[0]?.url ?? null
  },

  async artistCatalogue(artistId, previous, onProgress) {
    let state: ArtistCatalogue = previous ?? {
      id: artistId,
      tracks: [],
      releasesLoaded: 0,
      releasesTotal: 0,
      ownNext: 0,
      guestNext: 0,
      cachedAt: Date.now(),
    }
    const groups = [
      { field: 'ownNext', include: 'album,single' },
      { field: 'guestNext', include: 'appears_on,compilation' },
    ] as const
    for (const { field, include } of groups) {
      const stop = (state[field] ?? 0) + RELEASES_PER_LOAD
      while (state[field] !== null && state[field] < stop) {
        const offset: number = state[field]
        const page = await api<Paging<ApiAlbum>>(
          `/artists/${artistId}/albums?include_groups=${include}&limit=${ALBUM_PAGE}&offset=${offset}`,
        )
        const tracks = await tracksOfAlbums(api, page.items.filter(present))
        state = {
          ...state,
          tracks: dedupe([...state.tracks, ...tracks.filter((t) => roleOf(t, artistId) !== 'none')]),
          releasesLoaded: state.releasesLoaded + page.items.length,
          releasesTotal: state.releasesTotal + (offset === 0 ? page.total : 0),
          [field]: page.next ? offset + ALBUM_PAGE : null,
        }
        onProgress(state)
      }
    }
    return state
  },

  async setLiked(track, liked) {
    await api(`/me/library?uris=${encodeURIComponent(track.uri)}`, { method: liked ? 'PUT' : 'DELETE' })
  },

  async createPlaylist(name, description, tracks) {
    const playlist = await api<{ id: string; external_urls?: { spotify?: string } } | null>('/me/playlists', {
      method: 'POST',
      body: JSON.stringify({ name, description, public: false }),
    })
    if (!playlist?.id) throw new Error('Spotify did not confirm the new playlist. Check your library before you try again.')
    const uris = tracks.map((t) => t.uri).filter((u) => u.startsWith('spotify:track:'))
    for (let i = 0; i < uris.length; i += 100) {
      await api(`/playlists/${playlist.id}/items`, {
        method: 'POST',
        body: JSON.stringify({ uris: uris.slice(i, i + 100) }),
      })
    }
    return playlist.external_urls?.spotify ?? `https://open.spotify.com/playlist/${playlist.id}`
  },
})

async function tracksOfAlbum(api: Api, album: ApiAlbum): Promise<Track[]> {
  const tracks: Track[] = []
  let next: string | null = `/albums/${album.id}/tracks?limit=50`
  while (next) {
    const page: Paging<Omit<ApiTrack, 'album'>> = await api(next)
    tracks.push(...page.items.filter(present).map((t) => toTrack(t, album)).filter(present))
    next = page.next
  }
  return tracks
}

async function tracksOfAlbums(api: Api, albums: ApiAlbum[]): Promise<Track[]> {
  const tracks: Track[] = []
  for (let i = 0; i < albums.length; i += AT_ONCE) {
    const batch = await Promise.all(albums.slice(i, i + AT_ONCE).map((album) => tracksOfAlbum(api, album)))
    tracks.push(...batch.flat())
  }
  return tracks
}

export const spotifyLink = (track: Track) =>
  track.uri.startsWith('spotify:track:') ? `https://open.spotify.com/track/${track.uri.split(':')[2]}` : null
