import { memo, useEffect, useMemo } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  FadeOut,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'
import type { Season, SeasonChoice } from '../../../shared/seasons'
import { useTheme } from '../lib/theme'

const HEIGHT = 420

const FALL: Record<Season, { count: number; size: [number, number]; seconds: [number, number]; sway: number; up: boolean }> = {
  winter: { count: 20, size: [3, 7], seconds: [7, 13], sway: 18, up: false },
  spring: { count: 12, size: [8, 13], seconds: [8, 14], sway: 46, up: false },
  summer: { count: 14, size: [3, 8], seconds: [8, 15], sway: 14, up: true },
  autumn: { count: 11, size: [10, 16], seconds: [6, 11], sway: 60, up: false },
}

function Speck({ season, color, width }: { season: Season; color: string; width: number }) {
  const { size, seconds, sway, up } = FALL[season]
  const seed = useMemo(() => {
    const between = ([a, b]: [number, number]) => a + Math.random() * (b - a)
    return { x: Math.random() * width, phase: Math.random(), size: between(size), duration: between(seconds) * 1000, turn: Math.random() * 360 }
  }, [seconds, size, width])
  const progress = useSharedValue(0)
  useEffect(() => {
    progress.set(withRepeat(withTiming(1, { duration: seed.duration, easing: Easing.linear }), -1))
    return () => cancelAnimation(progress)
  }, [progress, seed.duration])
  const style = useAnimatedStyle(() => {
    const t = (progress.value + seed.phase) % 1
    return {
      opacity: interpolate(t, [0, 0.15, 0.7, 1], [0, 1, 0.9, 0]),
      transform: [
        { translateY: (up ? 1 - t : t) * HEIGHT },
        { translateX: Math.sin((t + seed.phase) * Math.PI * 4) * sway },
        { rotate: `${seed.turn + t * 540}deg` },
      ],
    }
  })
  const leaf = season === 'autumn' || season === 'spring'
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: seed.x,
          width: seed.size,
          height: leaf ? seed.size * 0.62 : seed.size,
          backgroundColor: color,
          borderTopLeftRadius: seed.size,
          borderBottomRightRadius: seed.size,
          borderTopRightRadius: leaf ? 2 : seed.size,
          borderBottomLeftRadius: leaf ? 2 : seed.size,
        },
        style,
      ]}
    />
  )
}

export const SeasonSky = memo(function SeasonSky({ season }: { season: SeasonChoice }) {
  const theme = useTheme()
  const { width } = useWindowDimensions()
  const still = useReducedMotion()
  const color = season === 'autumn' ? theme.pop : theme.second
  return (
    <View style={[StyleSheet.absoluteFill, styles.sky]}>
      <Animated.View key={season} entering={FadeIn.duration(600)} exiting={FadeOut.duration(600)} style={StyleSheet.absoluteFill}>
        {!still && season !== 'all' && Array.from({ length: FALL[season].count }, (_, i) => <Speck key={i} season={season} color={color} width={width} />)}
      </Animated.View>
    </View>
  )
})

const styles = StyleSheet.create({ sky: { height: HEIGHT, bottom: undefined, overflow: 'hidden', pointerEvents: 'none' } })
