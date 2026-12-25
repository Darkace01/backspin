import { StyleSheet, View } from 'react-native'
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useFrameCallback, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated'
import Svg, { Circle, Path } from 'react-native-svg'
import { scheduleOnRN } from 'react-native-worklets'
import { haptics } from '../lib/haptics'
import { Cover } from './Cover'

const { tick, thump } = haptics
const DEGREES_PER_MS = 0.2
const MS_PER_DEGREE = 45
const NOTCH = 20
const GROOVES = [47, 43.5, 40, 36.5, 33, 29.5, 26, 22.5]

export function Vinyl({
  size,
  playing,
  accent,
  cover,
  onScratch,
  onRelease,
}: {
  size: number
  playing: boolean
  accent: string
  cover?: string
  onScratch: (ms: number) => void
  onRelease: (ms: number) => void
}) {
  const still = useReducedMotion()
  const angle = useSharedValue(0)
  const held = useSharedValue(false)
  const last = useSharedValue(0)
  const travelled = useSharedValue(0)
  const notch = useSharedValue(0)
  const scale = useSharedValue(1)

  useFrameCallback((frame) => {
    if (!playing || held.value || still) return
    angle.value = (angle.value + Math.min(50, frame.timeSincePreviousFrame ?? 0) * DEGREES_PER_MS) % 360
  })

  const pan = usePanGesture({
    minDistance: 2,
    onBegin: (event) => {
      held.value = true
      travelled.value = 0
      notch.value = 0
      last.value = Math.atan2(event.y - size / 2, event.x - size / 2)
      scale.value = withSpring(0.97)
      scheduleOnRN(thump)
    },
    onUpdate: (event) => {
      const now = Math.atan2(event.y - size / 2, event.x - size / 2)
      let delta = ((now - last.value) * 180) / Math.PI
      if (delta > 180) delta -= 360
      if (delta < -180) delta += 360
      last.value = now
      angle.value += delta
      travelled.value += delta
      const step = Math.trunc(travelled.value / NOTCH)
      if (step !== notch.value) {
        notch.value = step
        scheduleOnRN(tick)
        scheduleOnRN(onScratch, travelled.value * MS_PER_DEGREE)
      }
    },
    onFinalize: () => {
      held.value = false
      scale.value = withSpring(1)
      scheduleOnRN(onRelease, travelled.value * MS_PER_DEGREE)
    },
  })

  const disc = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }, { scale: scale.value }] }))

  return (
    <GestureDetector gesture={pan}>
      <View style={{ width: size, height: size }} accessible accessibilityLabel="Record. Drag round to rewind or skip ahead.">
        <Animated.View style={[StyleSheet.absoluteFill, disc]}>
          <Svg width={size} height={size} viewBox="0 0 100 100">
            <Circle cx={50} cy={50} r={49.5} fill="#1a1012" stroke="#4a3a3c" strokeWidth={0.5} />
            {GROOVES.map((r) => (
              <Circle key={r} cx={50} cy={50} r={r} fill="none" stroke="#4a3a3c" strokeWidth={0.45} />
            ))}
            <Path d="M50 50 L22 11 A48 48 0 0 1 38 3.5Z" fill="#ffffff" opacity={0.09} />
            <Path d="M50 50 L78 89 A48 48 0 0 1 62 96.500Z" fill="#ffffff" opacity={0.09} />
            <Circle cx={50} cy={50} r={17} fill={accent} />
            <Path d="M40 43.500h20M43 57.500h14" stroke="#1a1012" strokeWidth={1.4} opacity={0.55} />
            <Circle cx={50} cy={50} r={1.7} fill="#1a1012" />
          </Svg>
          {cover && (
            <View style={[styles.label, { inset: size * 0.31 }]}>
              <Cover src={cover} size={size * 0.38} radius={size} />
              <View style={[styles.spindle, { borderColor: accent }]} />
            </View>
          )}
        </Animated.View>
      </View>
    </GestureDetector>
  )
}

const styles = StyleSheet.create({
  label: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  spindle: { position: 'absolute', width: 16, height: 16, borderRadius: 8, borderWidth: 4, backgroundColor: '#1a1012' },
})
