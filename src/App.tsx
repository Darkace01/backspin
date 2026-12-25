import { useEffect, useState } from 'react'
import { Icon, type IconName } from './components/Icon'
import { PlayerBar } from './components/PlayerBar'
import { useApp } from './lib/store'
import { Artists } from './views/Artists'
import { Mixtape } from './views/Mixtape'
import { Settings } from './views/Settings'
import { Stats } from './views/Stats'
import { TimeMachine } from './views/TimeMachine'
import { Welcome } from './views/Welcome'

const TABS: { id: string; label: string; icon: IconName }[] = [
  { id: 'time', label: 'Years', icon: 'dial' },
  { id: 'artists', label: 'Artists', icon: 'people' },
  { id: 'stats', label: 'Stats', icon: 'stats' },
  { id: 'mixtape', label: 'Mixtape', icon: 'tape' },
  { id: 'settings', label: 'Settings', icon: 'gear' },
]

const readRoute = () => {
  const [tab = '', id] = location.hash.replace(/^#\/?/, '').split('/')
  return { tab: TABS.some((t) => t.id === tab) ? tab : 'time', id: id ? decodeURIComponent(id) : null }
}

export function App() {
  const { source, busy, toast, notify, mixtape } = useApp()
  const [route, setRoute] = useState(readRoute)

  useEffect(() => {
    const onHash = () => {
      setRoute(readRoute())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const openArtist = (id: string | null) => {
    location.hash = id ? `/artists/${encodeURIComponent(id)}` : '/artists'
  }

  const message = toast && (
    <div className="toast" role="status">
      <span>{toast.text}</span>
      {toast.link && (
        <a href={toast.link} target="_blank" rel="noreferrer">
          Open in Spotify
        </a>
      )}
      <button className="ghost" onClick={() => notify(null)} aria-label="Dismiss">
        <Icon name="close" />
      </button>
    </div>
  )

  if (!source) {
    return (
      <>
        <Welcome />
        {message}
      </>
    )
  }

  return (
    <div className="app">
      <nav className="nav" aria-label="Main">
        <span className="brand">Backspin</span>
        {TABS.map((tab) => (
          <a key={tab.id} href={`#/${tab.id}`} aria-current={route.tab === tab.id ? 'page' : undefined}>
            <Icon name={tab.icon} />
            <span>{tab.label}</span>
            {tab.id === 'mixtape' && mixtape.length > 0 && <span className="badge">{mixtape.length}</span>}
          </a>
        ))}
        {busy && (
          <p className="busy" role="status">
            {busy}
          </p>
        )}
      </nav>
      <main>
        {route.tab === 'time' && <TimeMachine onArtist={openArtist} />}
        {route.tab === 'artists' && <Artists selected={route.id} onSelect={openArtist} />}
        {route.tab === 'stats' && <Stats onSettings={() => (location.hash = '/settings')} />}
        {route.tab === 'mixtape' && <Mixtape />}
        {route.tab === 'settings' && <Settings />}
      </main>
      <div className="dock">
        {message}
        <PlayerBar />
      </div>
    </div>
  )
}
