import { matchRelease } from './seasons'
import { dedupe, normalise, roleOf } from './tracks'
import type { ArtistRef, LikedTrack, MusicSource, Play, Track } from './types'

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const ROSTER: [name: string, genre: string, from: number, to: number][] = [
  ['The Paper Lanterns', 'rock', 1961, 1974],
  ['Odessa Quill', 'soul', 1963, 1981],
  ['Marlow & the Tides', 'rock', 1966, 1979],
  ['Delphine Achebe', 'jazz', 1958, 1985],
  ['Brass Meridian', 'funk', 1970, 1984],
  ['Tobias Wren', 'folk', 1968, 1992],
  ['Velvet Turnpike', 'disco', 1975, 1983],
  ['Neon Parish', 'pop', 1980, 1995],
  ['Static Bloom', 'punk', 1977, 1989],
  ['Ruby Okonkwo-Hart', 'soul', 1984, 2012],
  ['Glass Commuter', 'electronic', 1983, 2004],
  ['Kid Overpass', 'hip-hop', 1989, 2009],
  ['Southside Ledger', 'hip-hop', 1992, 2016],
  ['Hollow Coast', 'indie', 1991, 2008],
  ['Mina Farrow', 'pop', 1996, 2019],
  ['Lagos Night Bus', 'afrobeats', 2008, 2026],
  ['Temi Solace', 'afrobeats', 2015, 2026],
  ['Amber Station', 'r-n-b', 1998, 2021],
  ['Juno Vale', 'r-n-b', 2011, 2026],
  ['DJ Halfmoon', 'electronic', 2001, 2026],
  ['Cassette Weather', 'indie', 2009, 2026],
  ['Prince Adeyemi', 'hip-hop', 2012, 2026],
  ['Little Ferris', 'pop', 2014, 2026],
  ['Orla Finch', 'folk', 2006, 2026],
  ['Concrete Orchid', 'rock', 1999, 2022],
  ['Saint Pilot', 'electronic', 2017, 2026],
]

const FIRST = ['Midnight', 'Golden', 'Paper', 'Slow', 'Electric', 'Borrowed', 'Silver', 'Quiet', 'Burning', 'Second', 'Lonely', 'Velvet', 'Northern', 'Broken', 'Sunday', 'Distant', 'Crimson', 'Easy']
const SECOND = ['Avenue', 'Signal', 'Summer', 'Heart', 'River', 'Motel', 'Letters', 'Radio', 'Parade', 'Garden', 'Season', 'Machine', 'Window', 'Highway', 'Kingdom', 'Hours', 'Weather', 'Skyline']
const PHRASES = ['Call Me When It Rains', 'Nobody Told the Moon', 'Leave the Lights On', 'Two Trains Home', 'All My Friends Are Dancing', 'What the Tide Took', 'Before You Were Famous', 'Stay for the Encore', 'Good Luck, Honey', 'Half Past Forever']
const INKS = ['#4a1c2e', '#8a2f3c', '#24523f', '#5a3b78', '#a14f1d', '#22242a', '#c8402a', '#7a5a14']
const PAPERS = ['#e9d8a6', '#f2b5a0', '#b8d8d0', '#f4efe6', '#f0c14b', '#f6cfe0', '#cfe0a0', '#e8e8e8']

function sleeve(random: () => number): string {
  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]!
  const [paper, ink, accent] = [pick(PAPERS), pick(INKS), pick(INKS)]
  const n = () => Math.round(20 + random() * 60)
  const shapes = [
    () => `<circle cx="${n()}" cy="${n()}" r="${Math.round(18 + random() * 22)}" fill="${ink}"/><rect y="${n()}" width="100" height="6" fill="${accent}"/>`,
    () => Array.from({ length: 6 }, (_, i) => `<rect x="${8 + i * 15}" y="${100 - n()}" width="9" height="100" fill="${i % 2 ? ink : accent}"/>`).join(''),
    () => `<path d="M0 ${n()} Q 30 ${n()} 55 ${n()} T 100 ${n()} V100 H0Z" fill="${ink}"/><circle cx="${n()}" cy="24" r="10" fill="${accent}"/>`,
    () => [42, 32, 22, 12].map((r, i) => `<circle cx="50" cy="50" r="${r}" fill="${i % 2 ? paper : ink}"/>`).join(''),
  ]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="${paper}"/>${pick(shapes)()}</svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

function build(now: number) {
  const random = seeded(1999)
  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]!
  const artists = ROSTER.map(([name, genre, from, to], i) => ({ id: `demo-artist-${i}`, name, genre, from, to }))
  const tracks: Track[] = []
  const genres = new Map<string, string>()
  const pad = (n: number) => String(n).padStart(2, '0')
  const title = () => (random() < 0.2 ? pick(PHRASES) : `${pick(FIRST)} ${pick(SECOND)}`)

  for (const artist of artists) {
    for (let year = artist.from; year <= artist.to; year += 1) {
      const releases = 2 + Math.floor(random() * 2)
      for (let r = 0; r < releases; r += 1) {
        const date = `${year}-${pad(1 + Math.floor(random() * 12))}-${pad(1 + Math.floor(random() * 28))}`
        if (Date.parse(date) > now) continue
        const album = { id: `demo-album-${artist.id}-${year}-${r}`, name: title(), image: sleeve(random) }
        const releaseDate = year < 1970 && random() < 0.4 ? String(year) : date
        for (let n = 0; n < 3 + Math.floor(random() * 4); n += 1) {
          const credits: ArtistRef[] = [{ id: artist.id, name: artist.name }]
          const peers = artists.filter((a) => a.id !== artist.id && a.from <= year && a.to >= year)
          if (year > 1985 && random() < 0.32 && peers.length) {
            const guest = pick(peers)
            credits.push({ id: guest.id, name: guest.name })
          }
          const id = `demo-track-${tracks.length}`
          genres.set(id, artist.genre)
          tracks.push({
            id,
            uri: `demo:track:${id}`,
            name: title(),
            artists: credits,
            album,
            releaseDate,
            durationMs: 130_000 + Math.floor(random() * 190_000),
            explicit: artist.genre === 'hip-hop' && random() < 0.4,
          })
        }
      }
    }
  }

  const library = dedupe(tracks)
  const DAY = 86_400_000
  const affinity = new Map(artists.map((a) => [a.id, 0.05 + random() ** 3]))
  const liked: LikedTrack[] = library
    .filter((t) => random() < affinity.get(t.artists[0]!.id)! * 0.5)
    .map((track) => ({
      track,
      addedAt: Math.max(Date.parse(track.releaseDate), now - 2200 * DAY) + random() * 300 * DAY,
    }))
    .map((l) => ({ ...l, addedAt: Math.min(l.addedAt, now - random() * 40 * DAY) }))
    .sort((a, b) => b.addedAt - a.addedAt)

  const plays: Play[] = []
  const hours = [1, 1, 0, 0, 0, 0, 2, 5, 8, 6, 5, 5, 6, 5, 4, 5, 6, 9, 9, 7, 7, 8, 6, 3]
  const hourPool = hours.flatMap((weight, hour) => new Array<number>(weight).fill(hour))
  const start = now - 1100 * DAY
  let rotation = Array.from({ length: 14 }, () => pick(liked).track)
  for (let day = start; day < now; day += DAY) {
    if (random() < 0.12) continue
    if (random() < 0.12) rotation = Array.from({ length: 14 }, () => pick(liked).track)
    const midnight = new Date(day).setHours(0, 0, 0, 0)
    const total = 3 + Math.floor(random() * 14)
    const repeat = random() < 0.03 ? pick(rotation) : null
    for (let n = 0; n < total + (repeat ? 6 : 0); n += 1) {
      const track = repeat && n >= total ? repeat : random() < 0.6 ? pick(rotation) : random() < 0.7 ? pick(liked).track : pick(library)
      const at = midnight + pick(hourPool) * 3_600_000 + Math.floor(random() * 3_600_000)
      if (at > now) continue
      const skipped = random() < 0.08
      plays.push({
        id: `${at}:${track.id}`,
        trackId: track.id,
        name: track.name,
        artist: track.artists[0]!.name,
        album: track.album.name,
        at,
        ms: skipped ? 12_000 : track.durationMs,
        skipped,
        origin: 'import',
      })
    }
  }
  plays.sort((a, b) => a.at - b.at)
  return { library, liked, plays, genres }
}

let world: ReturnType<typeof build> | null = null
const demoWorld = () => (world ??= build(Date.now()))

const PAGE = 20

export const demoSource: MusicSource = {
  kind: 'demo',
  async profileName() {
    return 'Demo listener'
  },
  async searchCatalogue(query, offset) {
    const { library, genres } = demoWorld()
    const text = normalise(query.text)
    let undated = 0
    const matches = library.filter((t) => {
      if (query.genre && genres.get(t.id) !== query.genre) return false
      if (text && !normalise(`${t.name} ${t.artists.map((a) => a.name).join(' ')} ${t.album.name}`).includes(text)) return false
      const match = matchRelease(t.releaseDate, query.year, query.season, query.hemisphere)
      if (match === 'undated') undated += 1
      return match === 'yes'
    })
    return {
      tracks: matches.slice(offset, offset + PAGE),
      next: offset + PAGE < matches.length ? offset + PAGE : null,
      undated: offset === 0 ? undated : 0,
    }
  },
  async liked() {
    return demoWorld().liked
  },
  async recentPlays() {
    const { plays, library } = demoWorld()
    return { plays, tracks: library }
  },
  async tracksById(ids) {
    const wanted = new Set(ids)
    return demoWorld().library.filter((t) => wanted.has(t.id))
  },
  async artistCatalogue(artistId) {
    const tracks = demoWorld().library.filter((t) => roleOf(t, artistId) !== 'none')
    const releases = new Set(tracks.map((t) => t.album.id)).size
    return {
      id: artistId,
      tracks,
      releasesLoaded: releases,
      releasesTotal: releases,
      ownNext: null,
      guestNext: null,
      cachedAt: Date.now(),
    }
  },
  async setLiked() {},
  async createPlaylist() {
    return null
  },
}
