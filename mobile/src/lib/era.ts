import { useSyncExternalStore } from 'react'
import { ERAS, type Era } from './theme'

let current: Era = ERAS[4]!
const listeners = new Set<() => void>()

export const setEra = (era: Era) => {
  current = era
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useEra = (): Era => useSyncExternalStore(subscribe, () => current, () => current)
