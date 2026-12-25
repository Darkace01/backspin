import { normalise, songKey } from './tracks'
import type { LikedTrack, Play, Track } from './types'
import { monthsOf, releaseYear, SEASONS, type Hemisphere, type Season } from './seasons'

export interface Ranked {
  key: string
  name: string
  detail: string
  plays: number
  ms: number
  trackId: string
}

const DAY = 86_400_000
const MILESTONES = [1, 100, 500, 1_000, 2_500, 5_000, 10_000, 25_000, 50_000, 100_000, 250_000]

export function counted(plays: Play[]): Play[] {
  return plays.filter((p) => !p.skipped)
}

export function dayKey(at: number): string {
  const d = new Date(at)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function rank(plays: Play[], describe: (p: Play) => { key: string; name: string; detail: string }): Ranked[] {
  const totals = new Map<string, Ranked>()
  for (const play of counted(plays)) {
    const { key, name, detail } = describe(play)
    const entry = totals.get(key) ?? { key, name, detail, plays: 0, ms: 0, trackId: play.trackId }
    entry.plays += 1
    entry.ms += play.ms
    entry.trackId ||= play.trackId
    totals.set(key, entry)
  }
  return [...totals.values()].sort((a, b) => b.plays - a.plays || b.ms - a.ms)
}

export const topSongs = (plays: Play[]) =>
  rank(plays, (p) => ({ key: songKey(p.name, p.artist), name: p.name, detail: p.artist }))

export const topArtists = (plays: Play[]) =>
  rank(plays, (p) => ({ key: normalise(p.artist), name: p.artist, detail: '' }))

export const topAlbums = (plays: Play[]) =>
  rank(
    plays.filter((p) => p.album),
    (p) => ({ key: songKey(p.album, p.artist), name: p.album, detail: p.artist }),
  )

export function playCounts(plays: Play[]): Map<string, number> {
  return new Map(topSongs(plays).map((s) => [s.key, s.plays]))
}

export function clock(plays: Play[]): number[][] {
  const grid = Array.from({ length: 7 }, () => new Array<number>(24).fill(0))
  for (const play of counted(plays)) {
    const d = new Date(play.at)
    grid[(d.getDay() + 6) % 7]![d.getHours()]! += 1
  }
  return grid
}

export function streaks(plays: Play[], now: number): { current: number; longest: number } {
  const days = [...new Set(counted(plays).map((p) => dayKey(p.at)))].sort()
  let longest = 0
  let run = 0
  let previous = 0
  for (const day of days) {
    const [y, m, d] = day.split('-').map(Number)
    const index = Date.UTC(y!, m! - 1, d!) / DAY
    run = index === previous + 1 ? run + 1 : 1
    previous = index
    longest = Math.max(longest, run)
  }
  const today = new Date(now)
  const todayIndex = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / DAY
  return { current: previous >= todayIndex - 1 ? run : 0, longest }
}

export interface MonthTotal {
  key: string
  label: string
  hours: number
}

export function monthly(plays: Play[]): MonthTotal[] {
  if (plays.length === 0) return []
  const totals = new Map<string, number>()
  for (const play of plays) {
    const key = dayKey(play.at).slice(0, 7)
    totals.set(key, (totals.get(key) ?? 0) + play.ms)
  }
  const first = new Date(plays[0]!.at)
  const last = new Date(plays.at(-1)!.at)
  const months: MonthTotal[] = []
  for (let d = new Date(first.getFullYear(), first.getMonth(), 1); d <= last; d.setMonth(d.getMonth() + 1)) {
    const key = dayKey(d.getTime()).slice(0, 7)
    months.push({
      key,
      label: d.toLocaleString('en', { month: 'short', year: 'numeric' }),
      hours: (totals.get(key) ?? 0) / 3_600_000,
    })
  }
  return months
}

export function decades(plays: Play[], lookup: Map<string, Track>) {
  const totals = new Map<number, number>()
  let known = 0
  let yearSum = 0
  for (const play of counted(plays)) {
    const year = releaseYear(lookup.get(play.trackId)?.releaseDate ?? '')
    if (!year) continue
    known += 1
    yearSum += year
    const decade = Math.floor(year / 10) * 10
    totals.set(decade, (totals.get(decade) ?? 0) + 1)
  }
  const keys = [...totals.keys()].sort((a, b) => a - b)
  const rows = []
  for (let d = keys[0] ?? 0; keys.length > 0 && d <= keys.at(-1)!; d += 10) {
    rows.push({ decade: d, plays: totals.get(d) ?? 0 })
  }
  return { rows, known, averageYear: known ? Math.round(yearSum / known) : null }
}

export interface Fact {
  title: string
  headline: string
  body: string
  trackId?: string
}

const shortDate = (at: number) =>
  new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

const times = (n: number) => `${n.toLocaleString('en')} ${n === 1 ? 'time' : 'times'}`

export function facts(period: Play[], all: Play[], now: number): Fact[] {
  const plays = counted(period)
  if (plays.length === 0) return []
  const found: Fact[] = []

  const perDay = new Map<string, { count: number; play: Play }>()
  for (const play of plays) {
    const key = `${dayKey(play.at)}|${songKey(play.name, play.artist)}`
    const entry = perDay.get(key) ?? { count: 0, play }
    entry.count += 1
    perDay.set(key, entry)
  }
  const obsession = [...perDay.values()].reduce((a, b) => (b.count > a.count ? b : a))
  if (obsession.count >= 3) {
    found.push({
      title: 'Biggest one-day obsession',
      headline: obsession.play.name,
      body: `${times(obsession.count)} on ${shortDate(obsession.play.at)}, by ${obsession.play.artist}.`,
      trackId: obsession.play.trackId,
    })
  }

  const artistMonths = new Map<string, { name: string; months: Set<string> }>()
  for (const play of plays) {
    const key = normalise(play.artist)
    const entry = artistMonths.get(key) ?? { name: play.artist, months: new Set<string>() }
    entry.months.add(dayKey(play.at).slice(0, 7))
    artistMonths.set(key, entry)
  }
  const loyal = [...artistMonths.values()].reduce((a, b) => (b.months.size > a.months.size ? b : a))
  if (loyal.months.size >= 3) {
    found.push({
      title: 'Ride or die',
      headline: loyal.name,
      body: `You came back to them in ${loyal.months.size} different months.`,
    })
  }

  const late = topSongs(plays.filter((p) => new Date(p.at).getHours() < 5))[0]
  if (late && late.plays >= 2) {
    found.push({
      title: 'After-midnight song',
      headline: late.name,
      body: `Played ${times(late.plays)} between midnight and 5am, by ${late.detail}.`,
      trackId: late.trackId,
    })
  }

  const lastPlay = new Map<string, number>()
  const start = plays[0]!.at
  let comeback: { play: Play; gap: number } | null = null
  for (const play of counted(all)) {
    if (play.at > plays.at(-1)!.at) break
    const key = songKey(play.name, play.artist)
    const previous = lastPlay.get(key)
    if (previous !== undefined && play.at >= start && play.at - previous > (comeback?.gap ?? 60 * DAY)) {
      comeback = { play, gap: play.at - previous }
    }
    lastPlay.set(key, play.at)
  }
  if (comeback) {
    found.push({
      title: 'Best comeback',
      headline: comeback.play.name,
      body: `Back on ${shortDate(comeback.play.at)} after ${Math.round(comeback.gap / DAY).toLocaleString('en')} days away.`,
      trackId: comeback.play.trackId,
    })
  }

  const firstHeard = new Map<string, number>()
  for (const play of counted(all)) {
    const key = normalise(play.artist)
    if (!firstHeard.has(key)) firstHeard.set(key, play.at)
  }
  const historyStart = all[0]?.at ?? now
  if (start - historyStart > 30 * DAY) {
    const discovered = topArtists(plays).filter((a) => (firstHeard.get(a.key) ?? 0) >= start)
    if (discovered[0]) {
      found.push({
        title: 'Best discovery',
        headline: discovered[0].name,
        body: `One of ${discovered.length.toLocaleString('en')} artists you first heard in this period. You played them ${times(discovered[0].plays)}.`,
      })
    }
  }

  const skips = new Map<string, { play: Play; count: number }>()
  for (const play of period) {
    if (!play.skipped) continue
    const key = songKey(play.name, play.artist)
    const entry = skips.get(key) ?? { play, count: 0 }
    entry.count += 1
    skips.set(key, entry)
  }
  const mostSkipped = [...skips.values()].sort((a, b) => b.count - a.count)[0]
  if (mostSkipped && mostSkipped.count >= 3) {
    found.push({
      title: 'Always gets skipped',
      headline: mostSkipped.play.name,
      body: `Skipped ${times(mostSkipped.count)}. Maybe time to let it go.`,
      trackId: mostSkipped.play.trackId,
    })
  }

  return found
}

export function onThisDay(plays: Play[], now: number): { year: number; songs: Ranked[] }[] {
  const today = new Date(now)
  const byYear = new Map<number, Play[]>()
  for (const play of plays) {
    const d = new Date(play.at)
    if (d.getMonth() !== today.getMonth() || d.getDate() !== today.getDate()) continue
    if (d.getFullYear() === today.getFullYear()) continue
    byYear.set(d.getFullYear(), [...(byYear.get(d.getFullYear()) ?? []), play])
  }
  return [...byYear.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([year, list]) => ({ year, songs: topSongs(list).slice(0, 3) }))
    .filter((entry) => entry.songs.length > 0)
}

export function milestones(plays: Play[]): { count: number; play: Play }[] {
  const list = counted(plays)
  return MILESTONES
    .filter((n) => n <= list.length)
    .map((n) => ({ count: n, play: list[n - 1]! }))
}

export interface TeamUp {
  names: [string, string]
  songs: number
  tracks: Track[]
}

export function collaborations(liked: LikedTrack[]): TeamUp[] {
  const pairs = new Map<string, TeamUp>()
  for (const { track } of liked) {
    for (let i = 0; i < track.artists.length; i += 1) {
      for (let j = i + 1; j < track.artists.length; j += 1) {
        const [a, b] = [track.artists[i]!, track.artists[j]!].sort((x, y) => x.id.localeCompare(y.id))
        const key = `${a!.id}|${b!.id}`
        const entry = pairs.get(key) ?? { names: [a!.name, b!.name] as [string, string], songs: 0, tracks: [] }
        entry.songs += 1
        entry.tracks.push(track)
        pairs.set(key, entry)
      }
    }
  }
  return [...pairs.values()].sort((a, b) => b.songs - a.songs)
}

const HOUR = 3_600_000
const SESSION_GAP = 30 * 60_000

export type Moment = 'any' | 'morning' | 'afternoon' | 'evening' | 'night' | 'weekday' | 'weekend'

export function duringMoment(plays: Play[], moment: Moment): Play[] {
  if (moment === 'any') return plays
  return plays.filter((p) => {
    const d = new Date(p.at)
    const hour = d.getHours()
    const weekend = d.getDay() === 0 || d.getDay() === 6
    if (moment === 'weekend') return weekend
    if (moment === 'weekday') return !weekend
    if (moment === 'night') return hour < 5
    if (moment === 'morning') return hour >= 5 && hour < 12
    if (moment === 'afternoon') return hour >= 12 && hour < 18
    return hour >= 18
  })
}

export function previousPeriod(plays: Play[], period: string, now: number): Play[] | null {
  let from: number
  let to: number
  if (period.startsWith('last')) {
    const span = Number(period.slice(4)) * DAY
    from = now - 2 * span
    to = now - span
  } else {
    const year = Number(period)
    if (!year) return null
    const today = new Date(now)
    from = new Date(year - 1, 0, 1).getTime()
    to =
      year === today.getFullYear()
        ? new Date(year - 1, today.getMonth(), today.getDate(), today.getHours(), today.getMinutes()).getTime()
        : new Date(year, 0, 1).getTime()
  }
  if (!plays[0] || plays[0].at > from) return null
  return plays.filter((p) => p.at >= from && p.at < to)
}

export const hoursOf = (plays: Play[]): number => plays.reduce((sum, p) => sum + p.ms, 0) / HOUR

export interface Habits {
  minutesPerDay: number
  daysListened: number
  biggestDay: { at: number; hours: number; song: string } | null
  longestSession: { at: number; hours: number; songs: number } | null
  repeatShare: number
  skipShare: number | null
  newArtists: number
  oneOffs: number
}

export function habits(period: Play[], all: Play[]): Habits {
  const plays = counted(period)
  const days = new Map<string, Play[]>()
  for (const play of plays) {
    const key = dayKey(play.at)
    const list = days.get(key)
    if (list) list.push(play)
    else days.set(key, [play])
  }
  let biggest: Play[] = []
  let biggestMs = 0
  for (const list of days.values()) {
    const ms = list.reduce((sum, p) => sum + p.ms, 0)
    if (ms > biggestMs) {
      biggest = list
      biggestMs = ms
    }
  }
  let longest: Habits['longestSession'] = null
  let session = { at: 0, ms: 0, songs: 0, end: -Infinity }
  for (const play of plays) {
    if (play.at - session.end > SESSION_GAP) session = { at: play.at, ms: 0, songs: 0, end: 0 }
    session.ms += play.ms
    session.songs += 1
    session.end = play.at + play.ms
    if (session.ms / HOUR > (longest?.hours ?? 0)) longest = { at: session.at, hours: session.ms / HOUR, songs: session.songs }
  }
  const songs = topSongs(plays)
  const imported = period.filter((p) => p.origin === 'import')
  const start = plays[0]?.at ?? 0
  const before = new Set(all.filter((p) => p.at < start && !p.skipped).map((p) => normalise(p.artist)))
  return {
    minutesPerDay: days.size ? Math.round((hoursOf(plays) * 60) / days.size) : 0,
    daysListened: days.size,
    biggestDay: biggest[0] ? { at: biggest[0].at, hours: biggestMs / HOUR, song: topSongs(biggest)[0]!.name } : null,
    longestSession: longest,
    repeatShare: plays.length ? 1 - songs.length / plays.length : 0,
    skipShare: imported.length ? imported.filter((p) => p.skipped).length / imported.length : null,
    newArtists: topArtists(plays).filter((a) => !before.has(a.key)).length,
    oneOffs: songs.filter((s) => s.plays === 1).length,
  }
}

export function listenerType(plays: Play[]): { name: string; reason: string } | null {
  const list = counted(plays)
  if (list.length < 20) return null
  const percent = (n: number) => Math.round((n / list.length) * 100)
  const night = percent(duringMoment(list, 'night').length)
  const morning = percent(duringMoment(list, 'morning').length)
  const weekend = percent(duringMoment(list, 'weekend').length)
  const songs = topSongs(list)
  const fresh = percent(songs.length)
  const favourite = percent(topArtists(list)[0]!.plays)
  if (night >= 20) return { name: 'Night owl', reason: `${night}% of your plays happen between midnight and 5am.` }
  if (favourite >= 20) return { name: 'Superfan', reason: `${favourite}% of your plays go to ${topArtists(list)[0]!.name}.` }
  if (fresh >= 60) return { name: 'Explorer', reason: `You played ${songs.length.toLocaleString('en')} different songs and rarely repeat one.` }
  if (morning >= 40) return { name: 'Early bird', reason: `${morning}% of your plays happen before noon.` }
  if (weekend >= 40) return { name: 'Weekender', reason: `${weekend}% of your plays land on a Saturday or Sunday.` }
  return { name: 'Loyal listener', reason: `You play a favourite ${Math.round(list.length / songs.length)} times on average.` }
}

export function bySeason(plays: Play[], hemisphere: Hemisphere): { season: Season; hours: number; artist: Ranked; song: Ranked }[] {
  return SEASONS.flatMap((season) => {
    const months = monthsOf(season, hemisphere)
    const list = counted(plays).filter((p) => months.includes(new Date(p.at).getMonth() + 1))
    const artist = topArtists(list)[0]
    const song = topSongs(list)[0]
    return artist && song ? [{ season, hours: hoursOf(list), artist, song }] : []
  })
}

export function lostFavourites(plays: Play[], now: number): (Ranked & { days: number })[] {
  const last = new Map<string, number>()
  for (const play of counted(plays)) last.set(songKey(play.name, play.artist), play.at)
  return topSongs(plays)
    .filter((s) => s.plays >= 5)
    .map((s) => ({ ...s, days: Math.floor((now - (last.get(s.key) ?? now)) / DAY) }))
    .filter((s) => s.days >= 90)
    .slice(0, 30)
}

export function nextMilestone(plays: Play[]): { count: number; left: number; share: number } | null {
  const total = counted(plays).length
  const count = MILESTONES.find((n) => n > total)
  if (!count) return null
  return { count, left: count - total, share: total / count }
}
