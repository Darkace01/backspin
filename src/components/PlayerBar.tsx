import { player, usePlayer } from '../lib/player'
import { useApp } from '../lib/store'
import { duration } from '../../shared/tracks'
import { Cover } from './Cover'
import { Icon } from './Icon'

export function PlayerBar() {
  const { likedIds, toggleLike } = useApp()
  const { queue, index, playing, position, duration: length, mode, error } = usePlayer()
  const track = queue[index]
  if (error) {
    return (
      <div className="player player-error" role="alert">
        <span>{error}</span>
        <button className="ghost" onClick={player.dismissError} aria-label="Dismiss">
          <Icon name="close" />
        </button>
      </div>
    )
  }
  if (!track) return null

  if (mode === 'embed') {
    return (
      <section className="player player-embed" aria-label="Player">
        <iframe
          key={track.id}
          title={`Spotify player: ${track.name}`}
          src={`https://open.spotify.com/embed/track/${track.id}`}
          height="80"
          allow="autoplay; encrypted-media"
        />
        <button className="ghost" onClick={player.previous} aria-label="Previous song">
          <Icon name="previous" />
        </button>
        <button className="ghost" onClick={player.next} aria-label="Next song">
          <Icon name="next" />
        </button>
      </section>
    )
  }

  const liked = likedIds.has(track.id)
  return (
    <section className="player" aria-label="Player">
      <div className="player-track">
        <Cover src={track.album.image} size={48} />
        <div className="track-main">
          <span className="track-name">{track.name}</span>
          <span className="track-artists">{track.artists.map((a) => a.name).join(', ')}</span>
        </div>
        <button
          className={liked ? 'ghost is-on' : 'ghost'}
          aria-pressed={liked}
          aria-label={liked ? 'Unlike' : 'Like'}
          onClick={() => void toggleLike(track)}
        >
          <Icon name="heart" outline={!liked} />
        </button>
      </div>
      <div className="player-controls">
        <button className="ghost" onClick={player.previous} aria-label="Previous song">
          <Icon name="previous" />
        </button>
        <button className="round big" onClick={player.toggle} aria-label={playing ? 'Pause' : 'Play'}>
          <Icon name={playing ? 'pause' : 'play'} />
        </button>
        <button className="ghost" onClick={player.next} aria-label="Next song">
          <Icon name="next" />
        </button>
      </div>
      <div className="player-seek">
        <span>{duration(position)}</span>
        <input
          type="range"
          min={0}
          max={length}
          step={1000}
          value={Math.min(position, length)}
          onChange={(e) => player.seek(Number(e.target.value))}
          aria-label="Position in song"
        />
        <span>{duration(length)}</span>
        {mode === 'demo' && <span className="tag">Demo, no sound</span>}
      </div>
    </section>
  )
}
