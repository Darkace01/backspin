import type { ArtistRef, LikedTrack, Play, Track } from './types'

export function normalise(text: string): string {
  return text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
}

export function songKey(name: string, artist: string): string {
  return `${normalise(name)}|${normalise(artist)}`
}

export function trackSongKey(track: Track): string {
  return songKey(track.name, track.artists[0]?.name ?? '')
}

export function dedupe(tracks: Track[]): Track[] {
  const seen = new Map<string, Track>()
  for (const track of tracks) {
    const key = `${normalise(track.name)}|${track.artists.map((a) => a.id || normalise(a.name)).sort().join(',')}`
    const existing = seen.get(key)
    if (!existing || (track.releaseDate && track.releaseDate < existing.releaseDate)) seen.set(key, track)
  }
  return [...seen.values()]
}

export type Role = 'lead' | 'featured' | 'none'

export function roleOf(track: Track, artistId: string): Role {
  const position = track.artists.findIndex((a) => a.id === artistId)
  if (position < 0) return 'none'
  return position === 0 ? 'lead' : 'featured'
}

export interface LikedArtist extends ArtistRef {
  lead: number
  featured: number
  latest: number
  image?: string
}

export function likedArtists(liked: LikedTrack[]): LikedArtist[] {
  const artists = new Map<string, LikedArtist>()
  for (const { track, addedAt } of liked) {
    track.artists.forEach((artist, index) => {
      const entry = artists.get(artist.id) ?? { ...artist, lead: 0, featured: 0, latest: 0 }
      if (index === 0) {
        entry.lead += 1
        entry.image ??= track.album.image
      } else {
        entry.featured += 1
      }
      entry.latest = Math.max(entry.latest, addedAt)
      artists.set(artist.id, entry)
    })
  }
  return [...artists.values()].sort(
    (a, b) => b.lead + b.featured - (a.lead + a.featured) || a.name.localeCompare(b.name),
  )
}

export function trackFromPlay(play: Play): Track {
  return {
    id: play.trackId || play.id,
    uri: play.trackId ? `spotify:track:${play.trackId}` : '',
    name: play.name,
    artists: [{ id: '', name: play.artist }],
    album: { id: '', name: play.album },
    releaseDate: '',
    durationMs: play.ms,
    explicit: false,
  }
}

export function shuffled<T>(items: T[], random: () => number = Math.random): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j]!, copy[i]!]
  }
  return copy
}

export function duration(ms: number): string {
  const seconds = Math.round(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
