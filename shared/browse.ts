import { matchRelease, type Hemisphere, type SeasonChoice } from './seasons'
import type { Ranked } from './stats'
import { normalise, trackFromPlay, trackSongKey } from './tracks'
import type { CataloguePage, LikedTrack, Track } from './types'

export type Scope = 'all' | 'likes' | 'plays'
export type Sort = 'default' | 'released' | 'title' | 'artist' | 'shortest' | 'longest' | 'played'
export type Length = 'any' | 'short' | 'medium' | 'long'
export type Heard = 'any' | 'new' | 'played'
export type Lineup = 'any' | 'solo' | 'guests'

export const GENRES = [
  'afrobeats', 'blues', 'classical', 'country', 'dancehall', 'disco', 'drum-and-bass', 'electronic', 'folk', 'funk',
  'garage', 'gospel', 'grime', 'hip-hop', 'house', 'indie', 'jazz', 'latin', 'metal', 'pop', 'punk', 'r-n-b', 'reggae',
  'rock', 'soul', 'techno', 'amapiano', 'ambient', 'dubstep', 'emo', 'grunge', 'k-pop', 'ska', 'synth-pop', 'trap', 'trip-hop',
]

export interface BrowseInput {
  scope: Scope
  catalogue: CataloguePage
  liked: LikedTrack[]
  then: Ranked[]
  lookup: Map<string, Track>
  year: number
  season: SeasonChoice
  hemisphere: Hemisphere
  text: string
  clean: boolean
  familiar: boolean
  sort: Sort
  length?: Length
  heard?: Heard
  lineup?: Lineup
  unliked?: boolean
  originals?: boolean
  counts?: Map<string, number>
}

const ALTERNATE = /\b(live|remix|mixed|acoustic|karaoke|instrumental|sped up|slowed|demo|re-?recorded)\b/i
const isAlternate = (name: string) => ALTERNATE.test(/[([].*|\s-\s.*/.exec(name)?.[0] ?? '')

const fits = (ms: number, length: Length) =>
  length === 'any' || (length === 'short' ? ms < 180_000 : length === 'medium' ? ms >= 180_000 && ms <= 300_000 : ms > 300_000)

const COMPARE: Record<Exclude<Sort, 'played'>, ((a: Track, b: Track) => number) | null> = {
  default: null,
  released: (a, b) => a.releaseDate.localeCompare(b.releaseDate),
  title: (a, b) => a.name.localeCompare(b.name),
  shortest: (a, b) => a.durationMs - b.durationMs,
  longest: (a, b) => b.durationMs - a.durationMs,
  artist: (a, b) => (a.artists[0]?.name ?? '').localeCompare(b.artists[0]?.name ?? ''),
}

export function trackFromRanked(song: Ranked): Track {
  return trackFromPlay({
    id: song.key,
    trackId: song.trackId,
    name: song.name,
    artist: song.detail,
    album: '',
    at: 0,
    ms: song.ms / song.plays,
    skipped: false,
    origin: 'import',
  })
}

export function browse(input: BrowseInput): { list: Track[]; playsThen: Map<string, number>; undated: number } {
  const { scope, catalogue, liked, then, lookup, year, season, hemisphere, text, clean, familiar, sort } = input
  const { length = 'any', heard = 'any', lineup = 'any', unliked = false, originals = false, counts = new Map<string, number>() } = input
  let base: Track[] = []
  let undated = 0
  const playsThen = new Map<string, number>()
  if (scope === 'all') {
    base = catalogue.tracks
    undated = catalogue.undated
  } else if (scope === 'likes') {
    base = liked
      .map((l) => l.track)
      .filter((t) => {
        const match = matchRelease(t.releaseDate, year, season, hemisphere)
        if (match === 'undated') undated += 1
        return match === 'yes'
      })
  } else {
    base = then.map((song) => {
      const track = lookup.get(song.trackId) ?? trackFromRanked(song)
      playsThen.set(track.id, song.plays)
      return track
    })
  }
  const needle = scope === 'all' ? '' : normalise(text)
  const known = familiar ? new Set(liked.flatMap((l) => l.track.artists.map((a) => a.id))) : null
  const likedIds = unliked ? new Set(liked.map((l) => l.track.id)) : null
  const playsOf = (t: Track) => counts.get(trackSongKey(t)) ?? 0
  const list = base.filter(
    (t) =>
      fits(t.durationMs, length) &&
      (heard === 'any' || (playsOf(t) > 0) === (heard === 'played')) &&
      (lineup === 'any' || (t.artists.length > 1) === (lineup === 'guests')) &&
      (!likedIds || !likedIds.has(t.id)) &&
      (!originals || !isAlternate(t.name)) &&
      (!clean || !t.explicit) &&
      (!known || t.artists.some((a) => known.has(a.id))) &&
      (!needle || normalise(`${t.name} ${t.artists.map((a) => a.name).join(' ')} ${t.album.name}`).includes(needle)),
  )
  const order = sort === 'played' ? (a: Track, b: Track) => playsOf(b) - playsOf(a) : COMPARE[sort]
  return { list: order ? list.sort(order) : list, playsThen, undated }
}
