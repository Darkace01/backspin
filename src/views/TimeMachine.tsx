import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import { PlaylistDialog, type PlaylistDraft } from '../components/PlaylistDialog'
import { TrackList } from '../components/TrackList'
import { YearDial, type DialHandle } from '../components/YearDial'
import { browse, GENRES, type Scope, type Sort } from '../../shared/browse'
import { player } from '../lib/player'
import {
  CURRENT_YEAR,
  matchMoment,
  periodName,
  releaseYear,
  SEASON_LABEL,
  seasonMonthsLabel,
  SEASONS,
  type SeasonChoice,
  YEARS,
} from '../../shared/seasons'
import { counted, topSongs } from '../../shared/stats'
import { useApp } from '../lib/store'
import { shuffled } from '../../shared/tracks'
import type { Track } from '../../shared/types'

const SCOPES: Record<Scope, string> = {
  all: 'All music',
  likes: 'Songs I like',
  plays: 'What I played then',
}

const SEASON_CHOICES: SeasonChoice[] = ['all', ...SEASONS]

export function TimeMachine({ onArtist }: { onArtist: (id: string) => void }) {
  const { source, liked, plays, tracks: lookup, hemisphere, fail, hydrate } = useApp()
  const dial = useRef<DialHandle>(null)
  const [start] = useState(() => {
    const saved = Number(sessionStorage.getItem('backspin.year'))
    return YEARS.includes(saved) ? saved : 1999
  })
  const [shown, setShown] = useState(start)
  const [year, setYear] = useState(start)
  const [season, setSeason] = useState<SeasonChoice>('all')
  const [scope, setScope] = useState<Scope>('all')
  const [genre, setGenre] = useState('')
  const [typed, setTyped] = useState('')
  const [text, setText] = useState('')
  const [sort, setSort] = useState<Sort>('default')
  const [clean, setClean] = useState(false)
  const [familiar, setFamiliar] = useState(false)
  const [draft, setDraft] = useState<PlaylistDraft | null>(null)
  const [catalogue, setCatalogue] = useState<{ tracks: Track[]; next: number | null; undated: number }>({
    tracks: [],
    next: null,
    undated: 0,
  })
  const [loading, setLoading] = useState(false)
  const request = useRef(0)

  useEffect(() => sessionStorage.setItem('backspin.year', String(year)), [year])

  useEffect(() => {
    document.documentElement.dataset.season = season
    return () => {
      delete document.documentElement.dataset.season
    }
  }, [season])

  useEffect(() => {
    const timer = window.setTimeout(() => setText(typed), 400)
    return () => window.clearTimeout(timer)
  }, [typed])

  const load = async (offset: number) => {
    if (!source) return
    const id = ++request.current
    setLoading(true)
    if (offset === 0) setCatalogue({ tracks: [], next: null, undated: 0 })
    try {
      const page = await source.searchCatalogue({ year, season, hemisphere, genre, text }, offset)
      if (id !== request.current) return
      setCatalogue((current) => {
        const seen = new Set(current.tracks.map((t) => t.id))
        return {
          tracks: [...current.tracks, ...page.tracks.filter((t) => !seen.has(t.id))],
          next: page.next,
          undated: current.undated + page.undated,
        }
      })
    } catch (error) {
      if (id === request.current) fail(error)
    } finally {
      if (id === request.current) setLoading(false)
    }
  }

  useEffect(() => {
    if (scope === 'all') void load(0)
    else {
      request.current += 1
      setLoading(false)
    }
  }, [source, scope, year, season, hemisphere, genre, text])

  const totals = useMemo(() => {
    const map = new Map<number, number>()
    const add = (y: number) => map.set(y, (map.get(y) ?? 0) + 1)
    if (scope === 'plays') counted(plays).forEach((p) => add(new Date(p.at).getFullYear()))
    else liked.forEach((l) => add(releaseYear(l.track.releaseDate)))
    return map
  }, [liked, plays, scope])

  const then = useMemo(
    () =>
      scope === 'plays' ? topSongs(plays.filter((p) => matchMoment(p.at, year, season, hemisphere))).slice(0, 200) : [],
    [hemisphere, plays, scope, season, year],
  )

  useEffect(() => {
    if (then.length) void hydrate(then.slice(0, 50).map((s) => s.trackId))
  }, [then])

  const { list, playsThen, undated } = useMemo(
    () =>
      browse({ scope, catalogue, liked, then, lookup, year, season, hemisphere, text: typed, clean, familiar, sort }),
    [catalogue, clean, familiar, hemisphere, liked, lookup, scope, season, sort, then, typed, year],
  )

  const period = periodName(shown, season)
  const surprise = () => {
    const pool = scope === 'all' ? YEARS.filter((y) => y >= 1960) : [...totals.keys()].filter((y) => YEARS.includes(y))
    const pick = pool[Math.floor(Math.random() * pool.length)]
    if (pick) dial.current?.goTo(pick)
    if (scope !== 'plays') setSeason(SEASON_CHOICES[Math.floor(Math.random() * SEASON_CHOICES.length)]!)
  }

  const emptyText = {
    all: `No songs found for ${period} with these filters.`,
    likes: `You haven't liked any songs from ${period} yet.`,
    plays: `No plays recorded in ${period}. Import your Spotify history in Settings to fill in the past.`,
  }[scope]

  return (
    <div className="view time">
      <header className="time-head">
        <h1>
          <span className="time-season">{SEASON_LABEL[season]}</span>
          <span className="time-year">{shown}</span>
        </h1>
        <div className="time-actions">
          <button className="button primary" disabled={!list.length} onClick={() => void player.play(list)}>
            <Icon name="play" /> Play all
          </button>
          <button className="button" disabled={!list.length} onClick={() => void player.play(shuffled(list))}>
            Shuffle
          </button>
          <button
            className="button"
            disabled={!list.length}
            onClick={() =>
              setDraft({
                name: scope === 'plays' ? `My ${period}` : period,
                description:
                  scope === 'plays' ? `What I was playing in ${period}. Made with Backspin.` : `Songs from ${period}. Made with Backspin.`,
                tracks: list,
              })
            }
          >
            Make a playlist
          </button>
          <button className="button" onClick={surprise}>
            <Icon name="dice" /> Surprise me
          </button>
        </div>
      </header>

      <YearDial
        ref={dial}
        initial={start}
        year={shown}
        totals={totals}
        totalLabel={scope === 'plays' ? 'plays' : 'liked songs'}
        onSpin={setShown}
        onSettle={setYear}
      />

      <div className="seasons" role="group" aria-label="Season">
        {SEASON_CHOICES.map((s) => (
          <button key={s} className="season" data-season={s} aria-pressed={season === s} onClick={() => setSeason(s)}>
            {SEASON_LABEL[s]}
          </button>
        ))}
      </div>

      <div className="filters">
        <div className="segmented" role="group" aria-label="Which songs">
          {(Object.keys(SCOPES) as Scope[]).map((s) => (
            <button
              key={s}
              aria-pressed={scope === s}
              onClick={() => {
                setScope(s)
                if (s === 'plays' && !counted(plays).some((p) => new Date(p.at).getFullYear() === year)) {
                  dial.current?.goTo(CURRENT_YEAR)
                }
              }}
            >
              {SCOPES[s]}
            </button>
          ))}
        </div>
        <input type="search" placeholder="Song, artist or album" aria-label="Filter songs" value={typed} onChange={(e) => setTyped(e.target.value)} />
        {scope === 'all' && (
          <select value={genre} onChange={(e) => setGenre(e.target.value)} aria-label="Genre">
            <option value="">Any genre</option>
            {GENRES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        )}
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort by">
          <option value="default">{{ all: 'Best match', likes: 'Recently liked', plays: 'Most played' }[scope]}</option>
          <option value="released">Release date</option>
          <option value="title">Title</option>
          <option value="artist">Artist</option>
        </select>
        <label className="toggle">
          <input type="checkbox" checked={clean} onChange={(e) => setClean(e.target.checked)} /> Hide explicit
        </label>
        {scope === 'all' && (
          <label className="toggle">
            <input type="checkbox" checked={familiar} onChange={(e) => setFamiliar(e.target.checked)} /> Artists I like
          </label>
        )}
      </div>

      <p className="muted time-note">
        {scope === 'plays' ? 'Played' : 'Released'} {seasonMonthsLabel(season, hemisphere)} {shown}.
        {undated > 0 && ` ${undated} more came out in ${year}, but Spotify doesn't say which month.`}
      </p>

      {list.length > 0 && (
        <TrackList
          tracks={list}
          onArtist={onArtist}
          note={
            scope === 'plays'
              ? (t) => {
                  const n = playsThen.get(t.id) ?? 0
                  return `${n} ${n === 1 ? 'play' : 'plays'} then`
                }
              : undefined
          }
        />
      )}
      {loading && <p className="muted status">Digging through {period}…</p>}
      {!loading && list.length === 0 && <p className="empty">{emptyText}</p>}
      {!loading && scope === 'all' && catalogue.next !== null && (
        <button className="button more" onClick={() => void load(catalogue.next!)}>
          More from {period}
        </button>
      )}

      <PlaylistDialog draft={draft} onClose={() => setDraft(null)} />
    </div>
  )
}
