import { useSyncExternalStore } from 'react'
import { createCore, type CoreState } from '../../../shared/core'
import type { Hemisphere } from '../../../shared/seasons'
import { createApi, createSpotifySource } from '../../../shared/spotify'
import { accessToken, signOut } from './auth'
import { createPlayer, makeUsePlayer } from './player'
import { prefs } from './prefs'
import { storage } from './storage'

const api = createApi(accessToken)

export const player = createPlayer(api, (text) => core.actions.notify({ text }))
export const usePlayer = makeUsePlayer(player)

const core = createCore({
  spotify: createSpotifySource(api),
  storage,
  hemisphere: (prefs.get('hemisphere') as Hemisphere | null) ?? 'north',
  saveHemisphere: (value) => prefs.set('hemisphere', value),
  signOut,
  onSourceChange: (kind) => player.setMode(kind),
})

export const actions = core.actions

export const useApp = <T>(select: (state: CoreState) => T): T =>
  useSyncExternalStore(
    core.subscribe,
    () => select(core.getState()),
    () => select(core.getState()),
  )
