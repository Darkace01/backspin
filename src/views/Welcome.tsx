import { useState } from 'react'
import { clientId, redirectUri, startSignIn } from '../lib/auth'
import { useApp } from '../lib/store'

export function Welcome() {
  const { startDemo } = useApp()
  const [id, setId] = useState(clientId.get())
  const [copied, setCopied] = useState(false)
  const valid = /^[0-9a-f]{32}$/i.test(id.trim())
  return (
    <main className="welcome">
      <div className="welcome-intro">
        <p className="brand">Backspin</p>
        <h1>Spin back to any year of music.</h1>
        <p>
          Scroll through the years and seasons, dig into every song your favourite artists appear on, and see what your
          listening says about you.
        </p>
        <button className="button primary" onClick={startDemo}>
          Try it with demo music
        </button>
      </div>
      <form
        className="welcome-connect"
        onSubmit={(e) => {
          e.preventDefault()
          clientId.set(id)
          void startSignIn()
        }}
      >
        <h2>Connect your Spotify</h2>
        <ol>
          <li>
            Open the{' '}
            <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noreferrer">
              Spotify developer dashboard
            </a>{' '}
            and create an app. You need Spotify Premium.
          </li>
          <li>
            Add this redirect address:
            <span className="copy">
              <code>{redirectUri()}</code>
              <button
                type="button"
                className="textlink"
                onClick={() => void navigator.clipboard.writeText(redirectUri()).then(() => setCopied(true))}
              >
                {copied ? 'Copied' : 'Copy'}
              </button>
            </span>
          </li>
          <li>Tick Web API and Web Playback SDK, then save.</li>
          <li>Paste the app's Client ID here. You don't need the secret.</li>
        </ol>
        <label className="field">
          Client ID
          <input value={id} onChange={(e) => setId(e.target.value)} autoComplete="off" spellCheck={false} />
        </label>
        {id.trim() !== '' && !valid && <p className="muted">A Client ID is 32 letters and numbers.</p>}
        <button className="button primary" disabled={!valid}>
          Connect Spotify
        </button>
        <p className="muted">Everything Backspin learns stays in this browser. Disconnecting deletes it.</p>
      </form>
    </main>
  )
}
