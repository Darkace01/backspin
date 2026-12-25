import { useFocusEffect } from 'expo-router'
import { Accelerometer } from 'expo-sensors'
import { useCallback, useEffect, useRef } from 'react'
import { Platform } from 'react-native'

const FORCE = 1.9
const REST_MS = 1500

function listen(onShake: () => void) {
  if (Platform.OS === 'web') return
  let last = 0
  Accelerometer.setUpdateInterval(100)
  const subscription = Accelerometer.addListener(({ x, y, z }) => {
    const now = Date.now()
    if (Math.hypot(x, y, z) < FORCE || now - last < REST_MS) return
    last = now
    onShake()
  })
  return () => subscription.remove()
}

export function useShake(onShake: () => void) {
  const latest = useRef(onShake)
  latest.current = onShake
  useFocusEffect(useCallback(() => listen(() => latest.current()), []))
}

export function useShakeAnywhere(enabled: boolean, onShake: () => void) {
  const latest = useRef(onShake)
  latest.current = onShake
  useEffect(() => (enabled ? listen(() => latest.current()) : undefined), [enabled])
}
