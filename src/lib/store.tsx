import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from 'react'
import { createCore, type Core, type CoreState } from '../../shared/core'
import { demoSource } from '../../shared/demo'
import type { Hemisphere } from '../../shared/seasons'
import { isSignedIn, signOut } from './auth'
import { spotifySource } from './client'
import * as storage from './db'
import { player } from './player'

const HEMISPHERE_KEY = 'backspin.hemisphere'

const core = createCore({
  spotify: spotifySource,
  demo: demoSource,
  storage,
  hemisphere: (localStorage.getItem(HEMISPHERE_KEY) as Hemisphere | null) ?? 'north',
  saveHemisphere: (value) => localStorage.setItem(HEMISPHERE_KEY, value),
  signOut,
  onSourceChange(kind) {
    if (kind === 'demo') player.startDemo()
    else if (kind === 'spotify') player.startSpotify()
    else player.disconnect()
  },
})

type AppState = CoreState & Core['actions']

const Context = createContext<AppState | null>(null)

export function useApp(): AppState {
  const value = useContext(Context)
  if (!value) throw new Error('useApp needs AppProvider')
  return value
}

export function AppProvider({ children, signInError }: { children: ReactNode; signInError: string | null }) {
  const state = useSyncExternalStore(core.subscribe, core.getState)
  useEffect(() => {
    if (signInError) core.actions.notify({ text: signInError })
    if (isSignedIn()) void core.actions.startSpotify()
  }, [])
  return <Context.Provider value={{ ...state, ...core.actions }}>{children}</Context.Provider>
}
