import { useEffect, useRef, useState } from 'react'
import { useApp } from '../lib/store'
import type { Track } from '../../shared/types'
import { Icon } from './Icon'

export interface PlaylistDraft {
  name: string
  description: string
  tracks: Track[]
}

export function PlaylistDialog({ draft, onClose }: { draft: PlaylistDraft | null; onClose: () => void }) {
  const { savePlaylist, addToMixtape } = useApp()
  const ref = useRef<HTMLDialogElement>(null)
  const [name, setName] = useState('')
  const [removed, setRemoved] = useState<Set<string>>(new Set())
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (draft) {
      setName(draft.name)
      setRemoved(new Set())
      ref.current?.showModal()
    } else {
      ref.current?.close()
    }
  }, [draft])

  const chosen = draft?.tracks.filter((t) => t.uri && !removed.has(t.id)) ?? []

  return (
    <dialog ref={ref} className="dialog" onClose={onClose} aria-labelledby="playlist-title">
      {draft && (
        <form
          onSubmit={async (event) => {
            event.preventDefault()
            setSaving(true)
            const saved = await savePlaylist(name.trim(), draft.description, chosen)
            setSaving(false)
            if (saved) onClose()
          }}
        >
          <header>
            <h2 id="playlist-title">Make a playlist</h2>
            <button type="button" className="ghost" onClick={onClose} aria-label="Close">
              <Icon name="close" />
            </button>
          </header>
          <label className="field">
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} />
          </label>
          <p className="muted">
            {chosen.length} {chosen.length === 1 ? 'song' : 'songs'}. Untick any you don't want.
          </p>
          <ul className="picklist">
            {draft.tracks.map((track, i) => (
              <li key={`${track.id}-${i}`}>
                <label>
                  <input
                    type="checkbox"
                    checked={!removed.has(track.id)}
                    onChange={() =>
                      setRemoved((current) => {
                        const next = new Set(current)
                        if (!next.delete(track.id)) next.add(track.id)
                        return next
                      })
                    }
                  />
                  <span>{track.name}</span>
                  <span className="muted">{track.artists.map((a) => a.name).join(', ')}</span>
                </label>
              </li>
            ))}
          </ul>
          <footer>
            <button
              type="button"
              className="button"
              disabled={chosen.length === 0}
              onClick={() => {
                addToMixtape(chosen)
                onClose()
              }}
            >
              Keep as a temporary mixtape
            </button>
            <button className="button primary" disabled={saving || chosen.length === 0 || !name.trim()}>
              {saving ? 'Saving…' : 'Save to Spotify'}
            </button>
          </footer>
        </form>
      )}
    </dialog>
  )
}
