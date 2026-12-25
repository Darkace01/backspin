import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated'
import Svg, { Circle, Path, Rect } from 'react-native-svg'
import { paints } from '../lib/theme'
import { T } from './ui'

const RATIO = 0.64

function Reel({ x, wound, width, spinning }: { x: number; wound: number; width: number; spinning: boolean }) {
  const theme = paints.mixtape
  const still = useReducedMotion()
  const turn = useSharedValue(0)
  useEffect(() => {
    if (spinning && !still) turn.set(withRepeat(withTiming(turn.get() + 360, { duration: 2600, easing: Easing.linear }), -1))
    else cancelAnimation(turn)
    return () => cancelAnimation(turn)
  }, [spinning, still, turn])
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }))
  const size = width * 0.3
  return (
    <Animated.View style={[{ position: 'absolute', left: width * x - size / 2, top: width * 0.33 - size / 2, width: size, height: size }, style]}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Circle cx={50} cy={50} r={24 + 25 * Math.min(1, wound)} fill={theme.pop} />
        <Circle cx={50} cy={50} r={22} fill={theme.second} />
        <Path d="M50 30v40M32.700 40l34.600 20M67.300 40l-34.600 20" stroke={theme.ink} strokeWidth={6} />
        <Circle cx={50} cy={50} r={9} fill={theme.second} />
      </Svg>
    </Animated.View>
  )
}

export function TapeArt({ width, title, sideA, sideB, spinning }: { width: number; title: string; sideA: number; sideB: number; spinning: boolean }) {
  const theme = paints.mixtape
  return (
    <View style={{ width, height: width * RATIO }}>
      <Svg width={width} height={width * RATIO} viewBox="0 0 300 192" style={StyleSheet.absoluteFill}>
        <Rect x={0} y={0} width={300} height={192} rx={18} fill={theme.ink} />
        <Rect x={14} y={12} width={272} height={132} rx={10} fill={theme.second} />
        <Path d="M26 42h248" stroke={theme.ink} strokeWidth={1.5} opacity={0.35} />
        <Rect x={14} y={114} width={272} height={10} fill={theme.pop} />
        <Rect x={14} y={124} width={272} height={8} fill="#ffb52e" />
        <Rect x={50} y={52} width={200} height={94} rx={47} fill={theme.ink} />
        <Path d="M66 192l12-34h144l12 34z" fill={theme.bg} opacity={0.35} />
        <Circle cx={104} cy={176} r={5} fill={theme.bg} />
        <Circle cx={196} cy={176} r={5} fill={theme.bg} />
        {[[14, 180], [286, 180]].map(([cx, cy]) => (
          <Circle key={cx} cx={cx} cy={cy} r={4} fill={theme.bg} opacity={0.6} />
        ))}
      </Svg>
      <T kind="heading" color={theme.ink} numberOfLines={1} allowFontScaling={false} style={{ position: 'absolute', left: width * 0.09, right: width * 0.09, top: width * 0.052, fontSize: width * 0.052, lineHeight: width * 0.075 }}>
        {title}
      </T>
      <Reel x={0.32} wound={sideA} width={width} spinning={spinning} />
      <Reel x={0.68} wound={sideB} width={width} spinning={spinning} />
    </View>
  )
}
