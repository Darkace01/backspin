import { useState } from 'react'
import { useApp } from '../lib/store'
import type { Hemisphere } from '../../shared/seasons'

export function Settings() {
  const { source, name, busy, hemisphere, setHemisphere, importHistory, disconnect, sync, plays, liked } = useApp()
  const [confirming, setConfirming] = useState(false)
  const demo = source?.kind === 'demo'
  return (
    <div className="view settings">
      <header className="view-head">
        <h1>Settings</h1>
        <p className="muted">
          {demo ? 'You are using made-up demo data.' : `Connected to Spotify as ${name}.`} {liked.length.toLocaleString('en')} liked songs,{' '}
          {plays.length.toLocaleString('en')} plays.
        </p>
      </header>

      <section>
        <h2>Fill in your past listening</h2>
        <p>
          Spotify only tells apps about your last 50 plays. Backspin checks for new ones every 10 minutes while it's open, so
          longer gaps can lose plays. To get your whole history:
        </p>
        <ol>
          <li>
            Open{' '}
            <a href="https://www.spotify.com/account/privacy/" target="_blank" rel="noreferrer">
              Spotify's privacy page
            </a>{' '}
            and ask for your extended streaming history.
          </li>
          <li>Spotify emails you a zip file. It can take a few weeks.</li>
          <li>Unzip it and choose every JSON file whose name starts with "Streaming_History_Audio".</li>
        </ol>
        <label className="button primary file">
          Choose history files
          <input
            type="file"
            accept=".json,application/json"
            multiple
            disabled={busy !== null}
            onChange={(e) => {
              const files = [...(e.target.files ?? [])]
              e.target.value = ''
              if (files.length) void importHistory(files)
            }}
          />
        </label>
      </section>

      <section>
        <h2>Seasons</h2>
        <div className="segmented" role="group" aria-label="Hemisphere">
          {(['north', 'south'] as Hemisphere[]).map((h) => (
            <button key={h} aria-pressed={hemisphere === h} onClick={() => setHemisphere(h)}>
              {h === 'north' ? 'Summer in June' : 'Summer in December'}
            </button>
          ))}
        </div>
      </section>

      {!demo && (
        <section>
          <h2>Sync</h2>
          <button className="button" disabled={busy !== null} onClick={() => void sync()}>
            Check Spotify now
          </button>
        </section>
      )}

      <section>
        <h2>{demo ? 'Leave the demo' : 'Disconnect'}</h2>
        <p>
          {demo
            ? 'Go back and connect your own Spotify account.'
            : 'Signs you out and deletes everything Backspin stored in this browser, including imported history. Your Spotify account and saved playlists are not touched.'}
        </p>
        {demo || confirming ? (
          <button className={demo ? 'button primary' : 'button danger'} onClick={() => void disconnect()}>
            {demo ? 'Leave the demo' : 'Yes, disconnect and delete'}
          </button>
        ) : (
          <button className="button" onClick={() => setConfirming(true)}>
            Disconnect
          </button>
        )}
      </section>
    </div>
  )
}
