import { useMemo, useState } from 'react'
import { Icon } from '../components/Icon'
import { PlaylistDialog, type PlaylistDraft } from '../components/PlaylistDialog'
import { TrackList } from '../components/TrackList'
import { readyMixes } from '../../shared/mixes'
import { player } from '../lib/player'
import { useApp } from '../lib/store'
import { shuffled } from '../../shared/tracks'
import type { Track } from '../../shared/types'

const TAPES = [60, 90, 120]
const minutes = (tracks: Track[]) => tracks.reduce((sum, t) => sum + t.durationMs, 0) / 60_000

export function Mixtape() {
  const { mixtape, setMixtape, liked, plays, hemisphere } = useApp()
  const [draft, setDraft] = useState<PlaylistDraft | null>(null)
  const [tape, setTape] = useState(90)
  const [now] = useState(() => Date.now())
  const [round, setRound] = useState(0)
  const mixes = useMemo(() => readyMixes(liked, plays, hemisphere, now), [hemisphere, liked, now, plays, round])

  const side = tape / 2
  const { sideA, sideB, over } = useMemo(() => {
    const a: Track[] = []
    const b: Track[] = []
    const rest: Track[] = []
    for (const track of mixtape) {
      if (b.length === 0 && rest.length === 0 && minutes([...a, track]) <= side) a.push(track)
      else if (rest.length === 0 && minutes([...b, track]) <= side) b.push(track)
      else rest.push(track)
    }
    return { sideA: a, sideB: b, over: rest }
  }, [mixtape, side])

  const move = (index: number, by: number) => {
    const next = [...mixtape]
    const [track] = next.splice(index, 1)
    next.splice(index + by, 0, track!)
    setMixtape(next)
  }

  const sides = [
    { title: 'Side A', tracks: sideA, offset: 0 },
    { title: 'Side B', tracks: sideB, offset: sideA.length },
    { title: "Won't fit on this tape", tracks: over, offset: sideA.length + sideB.length },
  ].filter((s) => s.tracks.length > 0)

  return (
    <div className="view">
      <header className="view-head stats-head">
        <div>
          <h1>Mixtape</h1>
          <p className="muted">A temporary playlist. It stays here until you clear it or save it to Spotify.</p>
        </div>
        {mixtape.length > 0 && (
          <div className="time-actions">
            <button className="button primary" onClick={() => void player.play(mixtape)}>
              <Icon name="play" /> Play
            </button>
            <button className="button" onClick={() => setMixtape(shuffled(mixtape))}>
              Mix up the order
            </button>
            <button
              className="button"
              onClick={() => setDraft({ name: 'My mixtape', description: 'Made with Backspin.', tracks: mixtape })}
            >
              Save to Spotify
            </button>
            <button className="button" onClick={() => setMixtape([])}>
              Clear
            </button>
          </div>
        )}
      </header>

      {mixtape.length === 0 ? (
        <p className="empty">Your tape is blank. Press + next to any song, or start from a ready-made mix below.</p>
      ) : (
        <>
          <div className="tape">
            <div className="segmented" role="group" aria-label="Tape length">
              {TAPES.map((t) => (
                <button key={t} aria-pressed={tape === t} onClick={() => setTape(t)}>
                  C{t}
                </button>
              ))}
            </div>
            {[
              ['A', sideA],
              ['B', sideB],
            ].map(([label, tracks]) => (
              <div key={label as string} className="tape-side">
                <span>
                  Side {label as string}: {Math.round(minutes(tracks as Track[]))} of {side} min
                </span>
                <span className="meter">
                  <span style={{ width: `${(minutes(tracks as Track[]) / side) * 100}%` }} />
                </span>
              </div>
            ))}
          </div>
          {sides.map(({ title, tracks, offset }) => (
            <section key={title}>
              <h2>{title}</h2>
              <TrackList
                tracks={tracks}
                extra={(track, i) => (
                  <>
                    <button className="ghost" disabled={offset + i === 0} onClick={() => move(offset + i, -1)} aria-label={`Move ${track.name} up`}>
                      <Icon name="up" />
                    </button>
                    <button
                      className="ghost"
                      disabled={offset + i === mixtape.length - 1}
                      onClick={() => move(offset + i, 1)}
                      aria-label={`Move ${track.name} down`}
                    >
                      <Icon name="down" />
                    </button>
                    <button
                      className="ghost"
                      onClick={() => setMixtape(mixtape.filter((_, n) => n !== offset + i))}
                      aria-label={`Remove ${track.name}`}
                    >
                      <Icon name="close" />
                    </button>
                  </>
                )}
              />
            </section>
          ))}
        </>
      )}

      {mixes.length > 0 && (
        <section>
          <div className="section-head">
            <h2>Ready-made mixes</h2>
            <button className="textlink" onClick={() => setRound(round + 1)}>
              <Icon name="dice" /> Deal new songs
            </button>
          </div>
          <ul className="mixes">
            {mixes.map((mix) => (
              <li key={mix.id}>
                <h3>{mix.name}</h3>
                <p className="muted">{mix.description}</p>
                <p className="mix-peek">
                  {mix.tracks.slice(0, 3).map((t) => t.artists[0]?.name).join(', ')} and more, {mix.tracks.length} songs
                </p>
                <div>
                  <button className="button" onClick={() => void player.play(mix.tracks)}>
                    <Icon name="play" /> Play
                  </button>
                  <button
                    className="button"
                    onClick={() => setDraft({ name: mix.name, description: `${mix.description} Made with Backspin.`, tracks: mix.tracks })}
                  >
                    Save
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <PlaylistDialog draft={draft} onClose={() => setDraft(null)} />
    </div>
  )
}
