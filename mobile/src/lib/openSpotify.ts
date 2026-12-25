import { useSyncExternalStore } from 'react'
import { AppState, Linking, Platform } from 'react-native'

const STORE = Platform.select({
  ios: 'https://apps.apple.com/app/id324684580',
  android: 'https://play.google.com/store/apps/details?id=com.spotify.music',
  default: 'https://open.spotify.com',
})

let installed = true
const listeners = new Set<() => void>()

const check = async () => {
  const found = await Linking.canOpenURL('spotify:').catch(() => true)
  if (found === installed) return
  installed = found
  listeners.forEach((listener) => listener())
}

void check()
AppState.addEventListener('change', (state) => {
  if (state === 'active') void check()
})

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const useSpotifyInstalled = () => useSyncExternalStore(subscribe, () => installed, () => installed)

export const openSpotify = (path = '') => {
  void Linking.openURL(installed ? `https://open.spotify.com/${path}` : STORE).catch(() => undefined)
}
