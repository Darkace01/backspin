import { monthsOf, releaseMonth, releaseYear, type Hemisphere } from './seasons'
import { shuffled, trackSongKey } from './tracks'
import type { LikedTrack, Play, Track } from './types'
import { counted } from './stats'
import { songKey } from './tracks'

export interface Mix {
  id: string
  name: string
  description: string
  tracks: Track[]
}

const DAY = 86_400_000
const SIZE = 30

export function readyMixes(
  liked: LikedTrack[],
  plays: Play[],
  hemisphere: Hemisphere,
  now: number,
  random: () => number = Math.random,
): Mix[] {
  const lastPlayed = new Map<string, number>()
  for (const play of counted(plays)) lastPlayed.set(songKey(play.name, play.artist), play.at)
  const tracks = liked.map((l) => l.track)
  const mixes: Mix[] = []
  const add = (id: string, name: string, description: string, pool: Track[]) => {
    if (pool.length >= 5) mixes.push({ id, name, description, tracks: shuffled(pool, random).slice(0, SIZE) })
  }

  add(
    'forgotten',
    'Forgotten favourites',
    'Liked over six months ago and not played in the last three.',
    liked
      .filter((l) => l.addedAt < now - 180 * DAY && (lastPlayed.get(trackSongKey(l.track)) ?? 0) < now - 90 * DAY)
      .map((l) => l.track),
  )
  add(
    'summers',
    'Every summer at once',
    'Songs you like that came out in summer, whatever the year.',
    tracks.filter((t) => monthsOf('summer', hemisphere).includes(releaseMonth(t.releaseDate) ?? 0)),
  )
  add(
    'features',
    'Guest list',
    'Only songs you like with a featured artist.',
    tracks.filter((t) => t.artists.length > 1),
  )

  const byDecade = new Map<number, Track[]>()
  for (const track of tracks) {
    const year = releaseYear(track.releaseDate)
    if (!year) continue
    const decade = Math.floor(year / 10) * 10
    byDecade.set(decade, [...(byDecade.get(decade) ?? []), track])
  }
  for (const [decade, pool] of [...byDecade].sort((a, b) => b[1].length - a[1].length).slice(0, 4)) {
    add(`decade-${decade}`, `Your ${decade}s`, `Songs you like, released ${decade} to ${decade + 9}.`, pool)
  }

  const onePerYear = new Map<number, Track>()
  for (const track of shuffled(tracks, random)) {
    const year = releaseYear(track.releaseDate)
    if (year) onePerYear.set(year, track)
  }
  if (onePerYear.size >= 5) {
    mixes.push({
      id: 'one-a-year',
      name: 'One song per year',
      description: 'A walk through time, oldest first, one liked song from each year.',
      tracks: [...onePerYear].sort((a, b) => a[0] - b[0]).map(([, t]) => t),
    })
  }
  return mixes
}
