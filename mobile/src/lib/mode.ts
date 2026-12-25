import { useSyncExternalStore } from 'react'
import { useColorScheme } from 'react-native'
import { prefs } from './prefs'
import { dim, type Theme } from './theme'

export type Mode = 'system' | 'light' | 'dark'

const KEY = 'mode'
const saved = prefs.get(KEY)
let current: Mode = saved === 'light' || saved === 'dark' ? saved : 'system'
const listeners = new Set<() => void>()

export const setMode = (mode: Mode) => {
  current = mode
  prefs.set(KEY, mode)
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useMode = (): Mode => useSyncExternalStore(subscribe, () => current, () => current)

export const useDark = (): boolean => {
  const mode = useMode()
  const scheme = useColorScheme()
  return mode === 'system' ? scheme === 'dark' : mode === 'dark'
}

export const useShade = (theme: Theme): Theme => (useDark() ? dim(theme) : theme)
