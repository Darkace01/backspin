import type { ReactNode } from 'react'
import { player, usePlayer } from '../lib/player'
import { spotifyLink } from '../../shared/spotify'
import { useApp } from '../lib/store'
import { duration, trackSongKey } from '../../shared/tracks'
import type { Track } from '../../shared/types'
import { Cover } from './Cover'
import { Icon } from './Icon'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function released(date: string): string {
  const month = Number(date.slice(5, 7))
  return month ? `${MONTHS[month - 1]} ${date.slice(0, 4)}` : date.slice(0, 4)
}

export function TrackList({
  tracks,
  note,
  extra,
  onArtist,
}: {
  tracks: Track[]
  note?: (track: Track, index: number) => ReactNode
  extra?: (track: Track, index: number) => ReactNode
  onArtist?: (id: string) => void
}) {
  const { likedIds, toggleLike, addToMixtape, mixtape, counts } = useApp()
  const { queue, index: queueIndex, playing } = usePlayer()
  const currentId = queue[queueIndex]?.id
  const taped = new Set(mixtape.map((t) => t.id))

  return (
    <ul className="tracks">
      {tracks.map((track, i) => {
        const current = track.id === currentId
        const liked = likedIds.has(track.id)
        const link = spotifyLink(track)
        const count = counts.get(trackSongKey(track)) ?? 0
        return (
          <li key={`${track.id}-${i}`} className={current ? 'track is-current' : 'track'}>
            <button
              className="round"
              onClick={() => (current ? player.toggle() : void player.play(tracks, i))}
              aria-label={`${current && playing ? 'Pause' : 'Play'} ${track.name}`}
            >
              <Icon name={current && playing ? 'pause' : 'play'} />
            </button>
            <Cover src={track.album.image} />
            <div className="track-main">
              <span className="track-name">
                {track.name}
                {track.explicit && <abbr title="Explicit">E</abbr>}
              </span>
              <span className="track-artists">
                {track.artists.map((artist, n) => (
                  <span key={`${artist.id}-${n}`}>
                    {n === 1 && ' feat. '}
                    {n > 1 && ', '}
                    {onArtist && artist.id ? (
                      <button className="textlink" onClick={() => onArtist(artist.id)}>
                        {artist.name}
                      </button>
                    ) : (
                      artist.name
                    )}
                  </span>
                ))}
              </span>
            </div>
            <span className="track-album">{track.album.name}</span>
            <span className="track-note">
              {note ? note(track, i) : count > 0 ? `${count} ${count === 1 ? 'play' : 'plays'}` : ''}
            </span>
            <span className="track-date">{released(track.releaseDate)}</span>
            <span className="track-time">{duration(track.durationMs)}</span>
            <span className="track-actions">
              {extra ? (
                extra(track, i)
              ) : (
                <>
                  <button
                    className={liked ? 'ghost is-on' : 'ghost'}
                    aria-pressed={liked}
                    aria-label={liked ? `Unlike ${track.name}` : `Like ${track.name}`}
                    title={liked ? 'Unlike' : 'Like'}
                    onClick={() => void toggleLike(track)}
                    disabled={!track.uri}
                  >
                    <Icon name="heart" outline={!liked} />
                  </button>
                  <button
                    className={taped.has(track.id) ? 'ghost is-on' : 'ghost'}
                    aria-label={`Add ${track.name} to mixtape`}
                    title="Add to mixtape"
                    onClick={() => addToMixtape([track])}
                    disabled={!track.uri}
                  >
                    <Icon name={taped.has(track.id) ? 'check' : 'plus'} />
                  </button>
                </>
              )}
              {link && (
                <a className="ghost open-link" href={link} target="_blank" rel="noreferrer" title="Open in Spotify" aria-label={`Open ${track.name} in Spotify`}>
                  <Icon name="link" />
                </a>
              )}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
