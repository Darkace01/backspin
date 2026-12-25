import { useEffect, useMemo, useState } from 'react'
import { ColumnChart, ListeningClock } from '../components/Charts'
import { Cover } from '../components/Cover'
import { Icon } from '../components/Icon'
import { PlaylistDialog, type PlaylistDraft } from '../components/PlaylistDialog'
import { player } from '../lib/player'
import {
  clock,
  collaborations,
  counted,
  decades,
  facts,
  milestones,
  monthly,
  onThisDay,
  streaks,
  topAlbums,
  topArtists,
  topSongs,
  type Ranked,
} from '../../shared/stats'
import { useApp } from '../lib/store'
import type { Track } from '../../shared/types'

const DAY = 86_400_000
const number = (n: number) => n.toLocaleString('en')

export function Stats({ onSettings }: { onSettings: () => void }) {
  const { plays, tracks, liked, hydrate, source } = useApp()
  const [now] = useState(() => Date.now())
  const [period, setPeriod] = useState('all')
  const [draft, setDraft] = useState<PlaylistDraft | null>(null)

  const years = useMemo(() => [...new Set(plays.map((p) => new Date(p.at).getFullYear()))].sort((a, b) => b - a), [plays])
  const chosen = useMemo(() => {
    if (period === 'all') return plays
    if (period.startsWith('last')) return plays.filter((p) => p.at >= now - Number(period.slice(4)) * DAY)
    return plays.filter((p) => new Date(p.at).getFullYear() === Number(period))
  }, [now, period, plays])

  const stats = useMemo(() => {
    const songs = topSongs(chosen)
    return {
      songs,
      artists: topArtists(chosen),
      albums: topAlbums(chosen),
      hours: chosen.reduce((sum, p) => sum + p.ms, 0) / 3_600_000,
      count: counted(chosen).length,
      grid: clock(chosen),
      months: monthly(chosen),
      facts: facts(chosen, plays, now),
    }
  }, [chosen, now, plays])
  const streak = useMemo(() => streaks(plays, now), [now, plays])
  const today = useMemo(() => onThisDay(plays, now), [now, plays])
  const marks = useMemo(() => milestones(plays), [plays])
  const duos = useMemo(() => collaborations(liked).slice(0, 5), [liked])
  const ages = useMemo(() => decades(chosen, tracks), [chosen, tracks])

  useEffect(() => {
    void hydrate(stats.songs.slice(0, 200).map((s) => s.trackId))
  }, [stats.songs, source])

  if (plays.length === 0) {
    return (
      <div className="view">
        <header className="view-head">
          <h1>Your listening</h1>
        </header>
        <p className="empty">Nothing recorded yet. Play something on Spotify, or import your full history.</p>
        <button className="button primary" onClick={onSettings}>
          Import my history
        </button>
      </div>
    )
  }

  const songTracks = stats.songs
    .slice(0, 50)
    .map((s) => tracks.get(s.trackId))
    .filter((t): t is Track => t !== undefined)
  const since = new Date(plays[0]!.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div className="view">
      <header className="view-head stats-head">
        <div>
          <h1>Your listening</h1>
          <p className="muted">Recorded since {since}.</p>
        </div>
        <select value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Time period">
          <option value="all">All time</option>
          <option value="last28">Last 4 weeks</option>
          <option value="last182">Last 6 months</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </header>

      {chosen.length === 0 ? (
        <p className="empty">Nothing recorded in this period.</p>
      ) : (
        <>
          <section className="hero">
            <p className="hero-number">
              {number(Math.round(stats.hours))} <span>hours of music</span>
            </p>
            <dl className="figures">
              {[
                ['Plays', number(stats.count)],
                ['Different songs', number(stats.songs.length)],
                ['Artists', number(stats.artists.length)],
                ['Days in a row now', number(streak.current)],
                ['Longest run of days', number(streak.longest)],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          {stats.facts.length > 0 && (
            <section>
              <h2>Things you might not know</h2>
              <ul className="facts">
                {stats.facts.map((fact) => {
                  const track = fact.trackId ? tracks.get(fact.trackId) : undefined
                  return (
                    <li key={fact.title}>
                      <h3>{fact.title}</h3>
                      <p className="fact-name">{fact.headline}</p>
                      <p className="muted">{fact.body}</p>
                      {track && (
                        <button className="textlink" onClick={() => void player.play([track])}>
                          <Icon name="play" /> Play it
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          <div className="ranks">
            <Ranking title="Top artists" items={stats.artists} />
            <Ranking
              title="Top songs"
              items={stats.songs}
              cover={(s) => tracks.get(s.trackId)?.album.image}
              action={
                <button
                  className="textlink"
                  disabled={songTracks.length === 0}
                  onClick={() =>
                    setDraft({ name: 'My most played', description: 'My most played songs. Made with Backspin.', tracks: songTracks })
                  }
                >
                  Make a playlist
                </button>
              }
            />
            <Ranking title="Top albums" items={stats.albums} cover={(s) => tracks.get(s.trackId)?.album.image} />
          </div>

          {stats.months.length > 2 && (
            <section>
              <h2>Hours per month</h2>
              <ColumnChart
                heading="Hours per month"
                columns={stats.months.map((m, i) => ({
                  label: m.label,
                  axis: m.key.endsWith('-01') || (i === 0 && Number(m.key.slice(5)) < 10) ? m.key.slice(0, 4) : '',
                  value: m.hours,
                  display: `${number(Math.round(m.hours * 10) / 10)} hours`,
                }))}
              />
            </section>
          )}

          <div className="pair">
            <section>
              <h2>When you listen</h2>
              <ListeningClock grid={stats.grid} />
            </section>
            {ages.rows.length > 0 && (
              <section>
                <h2>What decades your music comes from</h2>
                <ColumnChart
                  heading="Plays by release decade"
                  columns={ages.rows.map((r) => ({
                    label: `released in the ${r.decade}s`,
                    axis: `${String(r.decade).slice(2)}s`,
                    value: r.plays,
                    display: `${number(r.plays)} plays`,
                  }))}
                />
                <p className="muted">
                  On average, the music you play came out in {ages.averageYear}. Based on the {number(ages.known)} plays with a known
                  release date.
                </p>
              </section>
            )}
          </div>
        </>
      )}

      <div className="pair">
        <section>
          <h2>On this day</h2>
          {today.length === 0 && <p className="muted">No plays on this date in earlier years.</p>}
          {today.map(({ year, songs }) => (
            <div key={year} className="day">
              <h3>{year}</h3>
              <ul className="plain">
                {songs.map((s) => (
                  <li key={s.key}>
                    {s.name} <span className="muted">{s.detail}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
        <section>
          <h2>Milestones</h2>
          <ul className="plain">
            {marks.map(({ count, play }) => (
              <li key={count}>
                <strong>{count === 1 ? 'First recorded play' : `Play number ${number(count)}`}</strong>
                <br />
                {play.name} <span className="muted">{play.artist}, {new Date(play.at).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</span>
              </li>
            ))}
          </ul>
        </section>
        {duos.length > 0 && (
          <section>
            <h2>Best team-ups in your likes</h2>
            <ul className="plain">
              {duos.map((d) => (
                <li key={d.names.join()}>
                  {d.names[0]} and {d.names[1]} <span className="muted">{d.songs} {d.songs === 1 ? 'song' : 'songs'}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <PlaylistDialog draft={draft} onClose={() => setDraft(null)} />
    </div>
  )
}

function Ranking({
  title,
  items,
  cover,
  action,
}: {
  title: string
  items: Ranked[]
  cover?: (item: Ranked) => string | undefined
  action?: React.ReactNode
}) {
  const [size, setSize] = useState(8)
  const max = items[0]?.plays ?? 1
  return (
    <section>
      <div className="section-head">
        <h2>{title}</h2>
        {action}
      </div>
      <ol className="ranking">
        {items.slice(0, size).map((item) => (
          <li key={item.key} title={`${number(item.plays)} plays, ${number(Math.round(item.ms / 60_000))} minutes`}>
            {cover && <Cover src={cover(item)} size={36} />}
            <div className="rank-main">
              <span className="track-name">{item.name}</span>
              {item.detail && <span className="track-artists">{item.detail}</span>}
              <span className="rank-bar" style={{ width: `${(item.plays / max) * 100}%` }} />
            </div>
            <span className="rank-count">{number(item.plays)}</span>
          </li>
        ))}
      </ol>
      {items.length > size && (
        <button className="textlink" onClick={() => setSize(size + 20)}>
          Show more
        </button>
      )}
    </section>
  )
}
