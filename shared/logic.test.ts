import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { browse, type BrowseInput } from './browse'
import { demoSource } from './demo'
import { mergePlays, parseHistoryFile } from './history'
import { readyMixes } from './mixes'
import { matchMoment, matchRelease } from './seasons'
import { createApi, createSpotifySource, searchText } from './spotify'
import {
  bySeason,
  clock,
  collaborations,
  duringMoment,
  facts,
  habits,
  listenerType,
  lostFavourites,
  milestones,
  monthly,
  nextMilestone,
  previousPeriod,
  streaks,
  topArtists,
  topSongs,
} from './stats'
import { dedupe, likedArtists, roleOf } from './tracks'
import type { Play, Track } from './types'

const spotifySource = createSpotifySource(createApi(async () => 'token'))

const track = (id: string, artists: string[], releaseDate = '1999-07-02', name = id): Track => ({
  id,
  uri: `spotify:track:${id}`,
  name,
  artists: artists.map((a) => ({ id: a, name: a })),
  album: { id: 'al', name: 'Album' },
  releaseDate,
  durationMs: 200_000,
  explicit: false,
})

const play = (name: string, at: Date, extra: Partial<Play> = {}): Play => ({
  id: `${at.getTime()}:${name}`,
  trackId: name,
  name,
  artist: 'A',
  album: 'B',
  at: at.getTime(),
  ms: 180_000,
  skipped: false,
  origin: 'import',
  ...extra,
})

describe('seasons', () => {
  it('matches release dates to a season in either hemisphere', () => {
    expect(matchRelease('1999-07-02', 1999, 'summer', 'north')).toBe('yes')
    expect(matchRelease('1999-07-02', 1999, 'summer', 'south')).toBe('no')
    expect(matchRelease('1999-12-02', 1999, 'winter', 'north')).toBe('yes')
    expect(matchRelease('1998-07-02', 1999, 'summer', 'north')).toBe('no')
  })

  it('separates dates that only have a year', () => {
    expect(matchRelease('1965', 1965, 'all', 'north')).toBe('yes')
    expect(matchRelease('1965', 1965, 'summer', 'north')).toBe('undated')
  })

  it('matches plays by local time', () => {
    expect(matchMoment(new Date(2024, 9, 3).getTime(), 2024, 'autumn', 'north')).toBe(true)
    expect(matchMoment(new Date(2024, 9, 3).getTime(), 2024, 'spring', 'north')).toBe(false)
  })
})

describe('artists', () => {
  it('counts lead and featured credits separately', () => {
    const liked = [track('1', ['x']), track('2', ['y', 'x']), track('3', ['y'])].map((t) => ({ track: t, addedAt: 1 }))
    expect(likedArtists(liked).map((a) => [a.id, a.lead, a.featured])).toEqual([
      ['x', 1, 1],
      ['y', 2, 0],
    ])
    expect(roleOf(track('2', ['y', 'x']), 'x')).toBe('featured')
  })

  it('keeps the earliest release of a repeated song', () => {
    const result = dedupe([track('new', ['x'], '2010-01-01', 'Song'), track('old', ['x'], '1999-01-01', 'song')])
    expect(result.map((t) => t.id)).toEqual(['old'])
  })
})

describe('history import', () => {
  const row = {
    ts: '2024-05-01T10:00:00Z',
    ms_played: 200_000,
    master_metadata_track_name: 'Song',
    master_metadata_album_artist_name: 'A',
    master_metadata_album_album_name: 'B',
    spotify_track_uri: 'spotify:track:abc',
    ip_addr: '1.2.3.4',
  }

  it('reads songs, ignores podcasts and drops private fields', () => {
    const { plays } = parseHistoryFile(JSON.stringify([row, { ts: row.ts, ms_played: 5, episode_name: 'Pod' }]))
    expect(plays).toHaveLength(1)
    expect(plays[0]).toMatchObject({ trackId: 'abc', name: 'Song', artist: 'A', skipped: false })
    expect(JSON.stringify(plays)).not.toContain('1.2.3.4')
  })

  it('reads the shorter account data format', () => {
    const { plays } = parseHistoryFile(
      JSON.stringify([{ endTime: '2024-05-01 10:00', artistName: 'A', trackName: 'Song', msPlayed: 4000 }]),
    )
    expect(plays[0]).toMatchObject({ name: 'Song', skipped: true, at: Date.parse('2024-05-01T10:00:00Z') })
  })

  it('does not double count synced plays inside imported dates or repeat imports', () => {
    const imported = [play('a', new Date(2024, 0, 1)), play('b', new Date(2024, 0, 10))]
    const synced = [
      play('a', new Date(2024, 0, 5), { origin: 'spotify' }),
      play('a', new Date(2024, 0, 20), { origin: 'spotify' }),
    ]
    const coverage = [{ from: imported[0]!.at, to: imported[1]!.at }]
    const once = mergePlays(synced, imported, coverage)
    expect(once).toHaveLength(3)
    expect(mergePlays(once, imported, coverage)).toHaveLength(3)
  })
})

describe('stats', () => {
  it('ranks by plays and leaves skips out', () => {
    const plays = [
      play('a', new Date(2024, 0, 1)),
      play('b', new Date(2024, 0, 1, 1)),
      play('b', new Date(2024, 0, 1, 2)),
      play('a', new Date(2024, 0, 1, 3), { skipped: true }),
    ]
    expect(topSongs(plays).map((s) => [s.name, s.plays])).toEqual([
      ['b', 2],
      ['a', 1],
    ])
    expect(topArtists(plays)[0]!.plays).toBe(3)
    expect(milestones(plays)).toHaveLength(1)
  })

  it('finds current and longest runs of days', () => {
    const plays = [1, 2, 3, 4, 8, 9].map((d) => play('a', new Date(2024, 2, d, 12)))
    expect(streaks(plays, new Date(2024, 2, 10, 9).getTime())).toEqual({ current: 2, longest: 4 })
    expect(streaks(plays, new Date(2024, 2, 12).getTime()).current).toBe(0)
  })

  it('counts days in a row across a clock change', () => {
    const plays = [29, 30, 31].map((d) => play('a', new Date(2024, 2, d, 0, 30)))
    plays.push(play('a', new Date(2024, 3, 1, 23, 30)))
    expect(streaks(plays, new Date(2024, 3, 1, 23, 45).getTime()).longest).toBe(4)
  })

  it('fills quiet months with zero', () => {
    const months = monthly([play('a', new Date(2024, 0, 31)), play('a', new Date(2024, 2, 1))])
    expect(months.map((m) => m.key)).toEqual(['2024-01', '2024-02', '2024-03'])
    expect(months[1]!.hours).toBe(0)
  })

  it('starts the week on Monday', () => {
    expect(clock([play('a', new Date(2024, 0, 1, 15))])[0]![15]).toBe(1)
  })

  it('spots a one-day obsession', () => {
    const plays = [1, 2, 3, 4].map((h) => play('loop', new Date(2024, 0, 1, 10 + h)))
    expect(facts(plays, plays, Date.now())[0]).toMatchObject({ headline: 'loop' })
  })
})

describe('listening habits', () => {
  it('splits sessions on a half-hour break and finds the biggest day', () => {
    const plays = [
      play('a', new Date(2024, 0, 1, 10, 0)),
      play('b', new Date(2024, 0, 1, 10, 3)),
      play('a', new Date(2024, 0, 1, 12, 0)),
      play('c', new Date(2024, 0, 2, 9, 0)),
    ]
    const result = habits(plays, plays)
    expect(result.longestSession?.songs).toBe(2)
    expect(result.daysListened).toBe(2)
    expect(new Date(result.biggestDay!.at).getDate()).toBe(1)
    expect(result.repeatShare).toBe(0.25)
    expect(result.oneOffs).toBe(2)
  })

  it('handles an empty period', () => {
    expect(habits([], [])).toMatchObject({ minutesPerDay: 0, biggestDay: null, longestSession: null, skipShare: null })
    expect(listenerType([])).toBeNull()
    expect(bySeason([], 'north')).toEqual([])
  })

  it('compares only with a period the history covers', () => {
    const now = new Date(2024, 5, 30).getTime()
    const plays = [play('a', new Date(2023, 0, 1)), play('b', new Date(2023, 7, 1)), play('c', new Date(2024, 1, 1))]
    expect(previousPeriod(plays, '2024', now)?.map((p) => p.name)).toEqual(['a'])
    expect(previousPeriod(plays, '2023', now)).toBeNull()
    expect(previousPeriod(plays, 'all', now)).toBeNull()
  })

  it('sorts plays into parts of the day, seasons and listener types', () => {
    const late = Array.from({ length: 20 }, (_, i) => play(`n${i}`, new Date(2024, 6, 1 + i, 2)))
    expect(duringMoment(late, 'night')).toHaveLength(20)
    expect(duringMoment(late, 'morning')).toHaveLength(0)
    expect(listenerType(late)?.name).toBe('Night owl')
    expect(bySeason(late, 'north').map((s) => s.season)).toEqual(['summer'])
    expect(bySeason(late, 'south').map((s) => s.season)).toEqual(['winter'])
  })

  it('finds favourites left alone and the next milestone', () => {
    const plays = [1, 2, 3, 4, 5].map((d) => play('old', new Date(2024, 0, d)))
    expect(lostFavourites(plays, new Date(2024, 6, 1).getTime()).map((s) => s.name)).toEqual(['old'])
    expect(lostFavourites(plays, new Date(2024, 1, 1).getTime())).toEqual([])
    expect(nextMilestone(plays)).toMatchObject({ count: 100, left: 95 })
  })

  it('keeps the songs behind each team-up', () => {
    const liked = ['1', '2'].map((id) => ({ track: track(id, ['x', 'y']), addedAt: 1 }))
    expect(collaborations(liked)[0]).toMatchObject({ songs: 2, tracks: [{ id: '1' }, { id: '2' }] })
  })
})

describe('song filters', () => {
  const tracks = [
    { ...track('short', ['a']), durationMs: 120_000 },
    { ...track('guest', ['a', 'b']), durationMs: 240_000 },
    { ...track('long', ['a'], '1999-07-02', 'Long (Live at Home)'), durationMs: 400_000 },
    { ...track('alive', ['a'], '1999-07-02', 'Live Forever'), durationMs: 280_000 },
  ]
  const ids = (extra: Partial<BrowseInput>) =>
    browse({
      scope: 'all',
      catalogue: { tracks, next: null, undated: 0 },
      liked: [{ track: tracks[0]!, addedAt: 1 }],
      then: [],
      lookup: new Map(),
      year: 1999,
      season: 'all',
      hemisphere: 'north',
      text: '',
      clean: false,
      familiar: false,
      sort: 'default',
      counts: new Map([['guest|a', 3]]),
      ...extra,
    }).list.map((t) => t.id)

  it('filters by length, line-up, plays, likes and version', () => {
    expect(ids({ length: 'short' })).toEqual(['short'])
    expect(ids({ length: 'medium' })).toEqual(['guest', 'alive'])
    expect(ids({ length: 'long' })).toEqual(['long'])
    expect(ids({ lineup: 'guests' })).toEqual(['guest'])
    expect(ids({ heard: 'played' })).toEqual(['guest'])
    expect(ids({ heard: 'new' })).toEqual(['short', 'long', 'alive'])
    expect(ids({ unliked: true })).toEqual(['guest', 'long', 'alive'])
    expect(ids({ originals: true })).toEqual(['short', 'guest', 'alive'])
  })

  it('sorts by length and plays without changing the source list', () => {
    expect(ids({ sort: 'longest' })[0]).toBe('long')
    expect(ids({ sort: 'played' })[0]).toBe('guest')
    expect(tracks.map((t) => t.id)).toEqual(['short', 'guest', 'long', 'alive'])
  })
})

describe('demo data', () => {
  it('supports every feature', async () => {
    const liked = await demoSource.liked([], () => undefined)
    const { plays } = await demoSource.recentPlays()
    expect(liked.length).toBeGreaterThan(50)
    expect(plays.length).toBeGreaterThan(3000)
    expect(likedArtists(liked).some((a) => a.featured > 0)).toBe(true)
    expect(readyMixes(liked, plays, 'north', Date.now()).length).toBeGreaterThan(4)
  })
})

describe('Spotify requests', () => {
  const calls: { url: string; method: string; body?: string }[] = []
  let respond: (url: string) => { status?: number; body: unknown; headers?: Record<string, string> }

  beforeEach(() => {
    calls.length = 0
    vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
      calls.push({ url, method: init.method ?? 'GET', body: init.body?.toString() })
      const { status = 200, body, headers } = respond(url)
      return new Response(body === null ? '' : JSON.stringify(body), { status, headers })
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  const raw = (id: string, date: string, artists = ['x']) => ({
    id,
    uri: `spotify:track:${id}`,
    name: id,
    artists: artists.map((a) => ({ id: a, name: a })),
    album: { id: 'al', name: 'Album', release_date: date, images: [] },
    duration_ms: 1000,
    explicit: false,
  })

  it('builds year searches', () => {
    expect(searchText({ year: 1999, genre: 'hip-hop', text: ' love ' })).toBe('love year:1999 genre:"hip-hop"')
  })

  it('pages search ten at a time and keeps only the season', async () => {
    respond = (url) => {
      const offset = Number(new URL(url).searchParams.get('offset'))
      return {
        body: {
          tracks: { items: [raw(`s${offset}`, '1999-07-01'), raw(`w${offset}`, '1999-01-01'), raw(`y${offset}`, '1999')], next: offset < 20 ? 'more' : null, total: 30 },
        },
      }
    }
    const page = await spotifySource.searchCatalogue({ year: 1999, season: 'summer', hemisphere: 'north', genre: '', text: '' }, 0)
    expect(page.tracks.map((t) => t.id)).toEqual(['s0', 's10', 's20'])
    expect(page).toMatchObject({ next: null, undated: 3 })
    expect(calls.every((c) => new URL(c.url).searchParams.get('limit') === '10')).toBe(true)
  })

  it('finds an artist on their own and other releases, following long albums', async () => {
    respond = (url) => {
      if (url.includes('/artists/x/albums')) {
        const id = url.includes('appears_on') ? 'guest' : 'own'
        return { body: { items: [{ id, name: 'n', release_date: '2001-01-01' }], next: null, total: 1 } }
      }
      if (url.includes('/albums/own/tracks')) return { body: { items: [raw('mine', '')], next: null, total: 1 } }
      if (url.includes('offset=1')) return { body: { items: [raw('feature', '', ['z', 'x'])], next: null, total: 2 } }
      return { body: { items: [raw('skip', '', ['z'])], next: 'https://api.spotify.com/v1/albums/guest/tracks?offset=1', total: 2 } }
    }
    const result = await spotifySource.artistCatalogue('x', undefined, () => undefined)
    expect(result.tracks.map((t) => [t.id, roleOf(t, 'x')])).toEqual([
      ['mine', 'lead'],
      ['feature', 'featured'],
    ])
    expect(result).toMatchObject({ ownNext: null, guestNext: null, releasesLoaded: 2, releasesTotal: 2 })
  })

  it('avoids the grouped requests Spotify has removed', async () => {
    respond = (url) => ({ body: raw(url.split('/').pop()!, '1999') })
    const found = await spotifySource.tracksById(['1', '2', '3', '4', '5'])
    expect(found.map((t) => t.id)).toEqual(['1', '2', '3', '4', '5'])
    expect(calls.every((c) => !c.url.includes('ids='))).toBe(true)
  })

  it('keeps the songs it has when a later request fails', async () => {
    respond = (url) => (url.endsWith('/5') ? { status: 404, body: {} } : { body: raw(url.split('/').pop()!, '1999') })
    expect(await spotifySource.tracksById(['1', '2', '3', '4', '5'])).toHaveLength(4)
  })

  it('creates a private playlist and adds songs a hundred at a time', async () => {
    respond = () => ({ body: { id: 'p1' } })
    const tracks = Array.from({ length: 130 }, (_, i) => track(String(i), ['x']))
    await spotifySource.createPlaylist('Mix', 'd', tracks)
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      'POST /v1/me/playlists',
      'POST /v1/playlists/p1/items',
      'POST /v1/playlists/p1/items',
    ])
    expect(JSON.parse(calls[0]!.body!)).toMatchObject({ public: false })
    expect(JSON.parse(calls[2]!.body!).uris).toHaveLength(30)
  })

  it('stops rereading liked songs once nothing is new, and notices removals', async () => {
    const known = ['b', 'c'].map((id) => ({ track: track(id, ['x']), addedAt: 1 }))
    const item = (id: string) => ({ added_at: '2024-01-01T00:00:00Z', track: raw(id, '1999') })
    respond = () => ({ body: { items: [item('b')], next: 'https://api.spotify.com/v1/page2', total: 2 } })
    expect(await spotifySource.liked(known, () => undefined)).toHaveLength(2)
    expect(calls).toHaveLength(1)
    respond = () => ({ body: { items: [item('b')], next: null, total: 1 } })
    expect((await spotifySource.liked(known, () => undefined)).map((l) => l.track.id)).toEqual(['b'])
  })

  it('does not retry when the quota is used up', async () => {
    respond = () => ({ status: 429, body: { error: { reason: 'QUOTA_EXCEEDED' } } })
    await expect(spotifySource.profileName()).rejects.toThrow('request allowance')
    expect(calls).toHaveLength(1)
  })

  it('accepts player commands whose reply is not JSON', async () => {
    vi.stubGlobal('fetch', async () => new Response('AbC123-not-json', { status: 200 }))
    const api = createApi(async () => 'token')
    await expect(api('/me/player/next', { method: 'POST' })).resolves.toBeNull()
    await expect(api('/me/player')).rejects.toThrow('something unexpected')
  })

  it('likes songs through the library address', async () => {
    respond = () => ({ body: null })
    await spotifySource.setLiked(track('1', ['x']), true)
    expect(calls[0]).toMatchObject({ method: 'PUT', url: 'https://api.spotify.com/v1/me/library?uris=spotify%3Atrack%3A1' })
  })
})
