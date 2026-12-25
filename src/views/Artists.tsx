import { useEffect, useMemo, useState } from 'react'
import { Cover } from '../components/Cover'
import { Icon } from '../components/Icon'
import { PlaylistDialog, type PlaylistDraft } from '../components/PlaylistDialog'
import { TrackList } from '../components/TrackList'
import { player } from '../lib/player'
import { useApp } from '../lib/store'
import { likedArtists, normalise, roleOf, shuffled } from '../../shared/tracks'
import type { ArtistCatalogue } from '../../shared/types'

type RoleFilter = 'any' | 'lead' | 'featured'

export function Artists({ selected, onSelect }: { selected: string | null; onSelect: (id: string | null) => void }) {
  return selected ? <ArtistPage key={selected} id={selected} onSelect={onSelect} /> : <ArtistIndex onSelect={onSelect} />
}

function ArtistIndex({ onSelect }: { onSelect: (id: string) => void }) {
  const { liked, busy } = useApp()
  const [text, setText] = useState('')
  const [sort, setSort] = useState<'songs' | 'name' | 'recent'>('songs')
  const [role, setRole] = useState<RoleFilter>('any')
  const artists = useMemo(() => likedArtists(liked), [liked])
  const list = useMemo(() => {
    const needle = normalise(text)
    const found = artists.filter(
      (a) =>
        normalise(a.name).includes(needle) &&
        (role === 'any' || (role === 'lead' ? a.lead > 0 : a.featured > 0 && a.lead === 0)),
    )
    if (sort === 'name') return found.toSorted((a, b) => a.name.localeCompare(b.name))
    if (sort === 'recent') return found.toSorted((a, b) => b.latest - a.latest)
    return found
  }, [artists, role, sort, text])

  return (
    <div className="view">
      <header className="view-head">
        <h1>Your artists</h1>
        <p className="muted">
          {artists.length.toLocaleString('en')} artists across {liked.length.toLocaleString('en')} songs you like.
        </p>
      </header>
      <div className="filters">
        <div className="segmented" role="group" aria-label="Which artists">
          <button aria-pressed={role === 'any'} onClick={() => setRole('any')}>
            Everyone
          </button>
          <button aria-pressed={role === 'lead'} onClick={() => setRole('lead')}>
            Main artists
          </button>
          <button aria-pressed={role === 'featured'} onClick={() => setRole('featured')}>
            Only as a guest
          </button>
        </div>
        <input type="search" placeholder="Find an artist" aria-label="Find an artist" value={text} onChange={(e) => setText(e.target.value)} />
        <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort by">
          <option value="songs">Most liked songs</option>
          <option value="recent">Recently liked</option>
          <option value="name">Name</option>
        </select>
      </div>
      <ul className="artists">
        {list.map((artist) => (
          <li key={artist.id}>
            <button onClick={() => onSelect(artist.id)}>
              <Cover src={artist.image} size={56} />
              <span className="track-main">
                <span className="track-name">{artist.name}</span>
                <span className="track-artists">
                  {[artist.lead && `${artist.lead} liked`, artist.featured && `${artist.featured} as a guest`].filter(Boolean).join(', ')}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {list.length === 0 && (
        <p className="empty">
          {liked.length === 0
            ? busy
              ? 'Reading your liked songs…'
              : 'Like some songs and their artists will show up here.'
            : 'No artists match that.'}
        </p>
      )}
    </div>
  )
}

function ArtistPage({ id, onSelect }: { id: string; onSelect: (id: string | null) => void }) {
  const { source, liked, likedIds, addToMixtape, fail, tracks: lookup, loadCatalogue, saveCatalogue } = useApp()
  const [catalogue, setCatalogue] = useState<ArtistCatalogue | null>(null)
  const [loading, setLoading] = useState(false)
  const [scope, setScope] = useState<'liked' | 'all'>('all')
  const [role, setRole] = useState<RoleFilter>('any')
  const [sort, setSort] = useState<'newest' | 'oldest' | 'title'>('newest')
  const [text, setText] = useState('')
  const [draft, setDraft] = useState<PlaylistDraft | null>(null)

  const likedHere = useMemo(() => liked.map((l) => l.track).filter((t) => roleOf(t, id) !== 'none'), [id, liked])
  const name = useMemo(() => {
    const pools = [likedHere, catalogue?.tracks ?? [], [...lookup.values()]]
    for (const pool of pools) for (const t of pool) for (const a of t.artists) if (a.id === id) return a.name
    return 'Artist'
  }, [catalogue, id, likedHere, lookup])

  const load = async (previous: ArtistCatalogue | undefined, active: () => boolean = () => true) => {
    if (!source) return
    setLoading(true)
    try {
      const result = await source.artistCatalogue(id, previous, (partial) => active() && setCatalogue(partial))
      if (!active()) return
      setCatalogue(result)
      await saveCatalogue(result)
    } catch (error) {
      if (active()) fail(error)
    } finally {
      if (active()) setLoading(false)
    }
  }

  useEffect(() => {
    let mounted = true
    void (async () => {
      const cached = await loadCatalogue(id)
      if (!mounted) return
      if (cached) setCatalogue(cached)
      else await load(undefined, () => mounted)
    })()
    return () => {
      mounted = false
    }
  }, [id, source])

  const base = useMemo(() => {
    if (scope === 'liked') return likedHere
    const all = catalogue?.tracks ?? []
    const seen = new Set(all.map((t) => t.id))
    return [...all, ...likedHere.filter((t) => !seen.has(t.id))]
  }, [catalogue, likedHere, scope])

  const counts = useMemo(
    () => ({
      any: base.length,
      lead: base.filter((t) => roleOf(t, id) === 'lead').length,
      featured: base.filter((t) => roleOf(t, id) === 'featured').length,
    }),
    [base, id],
  )

  const list = useMemo(() => {
    const needle = normalise(text)
    const found = base.filter(
      (t) =>
        (role === 'any' || roleOf(t, id) === role) &&
        (!needle || normalise(`${t.name} ${t.album.name} ${t.artists.map((a) => a.name).join(' ')}`).includes(needle)),
    )
    if (sort === 'title') return found.sort((a, b) => a.name.localeCompare(b.name))
    return found.sort((a, b) => (sort === 'newest' ? -1 : 1) * a.releaseDate.localeCompare(b.releaseDate))
  }, [base, id, role, sort, text])

  const more = catalogue !== null && (catalogue.ownNext !== null || catalogue.guestNext !== null)

  return (
    <div className="view">
      <button className="textlink back" onClick={() => onSelect(null)}>
        <Icon name="back" /> All artists
      </button>
      <header className="view-head artist-head">
        <Cover src={(likedHere.find((t) => roleOf(t, id) === 'lead') ?? base[0])?.album.image} size={96} />
        <div>
          <h1>{name}</h1>
          <p className="muted">
            You like {base.filter((t) => likedIds.has(t.id)).length} of {base.length.toLocaleString('en')} songs loaded.
          </p>
        </div>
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
                name: role === 'featured' ? `${name}: the guest spots` : name,
                description: `Songs with ${name}. Made with Backspin.`,
                tracks: list,
              })
            }
          >
            Make a playlist
          </button>
          <button className="button" disabled={!list.length} onClick={() => addToMixtape(list)}>
            Add to mixtape
          </button>
        </div>
      </header>
      <div className="filters">
        <div className="segmented" role="group" aria-label="Which songs">
          <button aria-pressed={scope === 'all'} onClick={() => setScope('all')}>
            All songs
          </button>
          <button aria-pressed={scope === 'liked'} onClick={() => setScope('liked')}>
            Songs I like ({likedHere.length})
          </button>
        </div>
        <div className="segmented" role="group" aria-label="Artist's role">
          <button aria-pressed={role === 'any'} onClick={() => setRole('any')}>
            Everything ({counts.any})
          </button>
          <button aria-pressed={role === 'lead'} onClick={() => setRole('lead')}>
            Their own ({counts.lead})
          </button>
          <button aria-pressed={role === 'featured'} onClick={() => setRole('featured')}>
            Featured on ({counts.featured})
          </button>
        </div>
        <input type="search" placeholder="Song or album" aria-label="Filter songs" value={text} onChange={(e) => setText(e.target.value)} />
        <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort by">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="title">Title</option>
        </select>
      </div>
      <TrackList tracks={list} onArtist={onSelect} />
      {loading && (
        <p className="muted status">
          Going through their releases{catalogue ? `: ${catalogue.releasesLoaded} so far, ${catalogue.tracks.length} songs found` : ''}…
        </p>
      )}
      {!loading && list.length === 0 && <p className="empty">No songs match that.</p>}
      {!loading && scope === 'all' && more && (
        <button className="button more" onClick={() => void load(catalogue)}>
          Load more releases ({catalogue.releasesLoaded} of {catalogue.releasesTotal} checked)
        </button>
      )}
      <PlaylistDialog draft={draft} onClose={() => setDraft(null)} />
    </div>
  )
}
