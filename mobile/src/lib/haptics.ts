import * as Haptics from 'expo-haptics'
import { Platform, Vibration } from 'react-native'
import { prefs } from './prefs'

const KEY = 'haptics'
const TICK_GAP_MS = 35
const SCROLL_GAP_MS = 60

export type Strength = 'off' | 'light' | 'strong'

const saved = prefs.get(KEY)
let strength: Strength = saved === 'off' || saved === 'light' ? saved : 'strong'
let lastTick = 0

const PULSES: Record<Exclude<Strength, 'off'>, Record<'scroll' | 'tick' | 'tap' | 'thump', number>> = {
  light: { scroll: 6, tick: 9, tap: 12, thump: 24 },
  strong: { scroll: 16, tick: 22, tap: 28, thump: 50 },
}

const pulse = (kind: keyof (typeof PULSES)['light'], ios: () => Promise<void>) => {
  if (strength === 'off') return
  if (Platform.OS === 'android') Vibration.vibrate(PULSES[strength][kind])
  else ios().catch(() => undefined)
}

const notice = (type: Haptics.NotificationFeedbackType, pattern: number[]) => {
  if (strength === 'off') return
  if (Platform.OS === 'android') Vibration.vibrate(pattern)
  else Haptics.notificationAsync(type).catch(() => undefined)
}

const spaced = (gap: number, run: () => void) => {
  const now = Date.now()
  if (now - lastTick < gap) return
  lastTick = now
  run()
}

export const haptics = {
  strength: () => strength,
  setStrength(value: Strength) {
    strength = value
    prefs.set(KEY, value)
    haptics.thump()
  },
  scroll: () => spaced(SCROLL_GAP_MS, () => pulse('scroll', Haptics.selectionAsync)),
  tick: () => spaced(TICK_GAP_MS, () => pulse('tick', Haptics.selectionAsync)),
  tap: () => pulse('tap', () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  thump: () => pulse('thump', () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)),
  success: () => notice(Haptics.NotificationFeedbackType.Success, [0, 20, 70, 35]),
  warn: () => notice(Haptics.NotificationFeedbackType.Warning, [0, 45, 90, 45]),
}
