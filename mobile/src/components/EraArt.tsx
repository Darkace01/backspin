import { StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle, useReducedMotion, ZoomIn, ZoomOut, type SharedValue } from 'react-native-reanimated'
import Svg, { Circle, G, Path, Rect } from 'react-native-svg'
import { useDark } from '../lib/mode'
import { dim, type Era, type EraObject, type Theme } from '../lib/theme'

const RINGS = [88, 80, 72, 64, 56]
const SPINS: EraObject[] = ['single', 'album', 'disc']

const wedge = (from: number, to: number, r: number) => {
  const point = (deg: number) => `${100 + r * Math.cos((deg * Math.PI) / 180)} ${100 + r * Math.sin((deg * Math.PI) / 180)}`
  return `M100 100 L${point(from)} A${r} ${r} 0 0 1 ${point(to)}Z`
}

function Record({ theme, label, hole }: { theme: Theme; label: number; hole: number }) {
  return (
    <>
      <Circle cx={100} cy={100} r={96} fill={theme.ink} />
      {RINGS.map((r) => (
        <Circle key={r} cx={100} cy={100} r={r} fill="none" stroke={theme.bg} strokeWidth={0.8} opacity={0.35} />
      ))}
      <Path d={wedge(200, 226, 94)} fill="#ffffff" opacity={0.16} />
      <Path d={wedge(20, 46, 94)} fill="#ffffff" opacity={0.16} />
      <Circle cx={100} cy={100} r={label} fill={theme.pop} />
      <Path d={`M${100 - label * 0.6} ${100 - label * 0.55}h${label * 1.2}M${100 - label * 0.4} ${100 + label * 0.6}h${label * 0.8}`} stroke={theme.second} strokeWidth={4} />
      <Circle cx={100} cy={100} r={hole} fill={theme.bg} />
    </>
  )
}

function Drawing({ object, theme }: { object: EraObject; theme: Theme }) {
  const { ink, pop, second, bg } = theme
  switch (object) {
    case 'single':
      return <Record theme={theme} label={46} hole={19} />
    case 'album':
      return <Record theme={theme} label={34} hole={4} />
    case 'radio':
      return (
        <>
          <Path d="M46 52 L150 6" stroke={ink} strokeWidth={5} strokeLinecap="round" />
          <Circle cx={150} cy={6} r={5} fill={ink} />
          <Rect x={8} y={46} width={184} height={132} rx={22} fill={ink} />
          <Rect x={14} y={46} width={178} height={124} rx={20} fill={pop} />
          <Circle cx={68} cy={108} r={44} fill={ink} />
          {[-24, -12, 0, 12, 24].flatMap((x) => [-24, -12, 0, 12, 24].filter((y) => x * x + y * y < 1000).map((y) => <Circle key={`${x}${y}`} cx={68 + x} cy={108 + y} r={3.6} fill={second} />))}
          <Rect x={122} y={64} width={58} height={34} rx={6} fill={second} />
          <Path d="M128 90h46M132 82v8M142 78v12M152 82v8M162 78v12M170 82v8" stroke={ink} strokeWidth={2} />
          <Path d="M147 70v24" stroke={pop} strokeWidth={3} />
          <Circle cx={151} cy={132} r={23} fill={second} />
          <Path d="M151 132V114" stroke={ink} strokeWidth={5} strokeLinecap="round" />
        </>
      )
    case 'cassette':
      return (
        <>
          <Rect x={4} y={38} width={192} height={128} rx={12} fill={ink} />
          <Rect x={16} y={50} width={168} height={82} rx={6} fill={second} />
          <Path d="M24 62h112" stroke={ink} strokeWidth={2.5} opacity={0.5} />
          <Rect x={16} y={74} width={168} height={12} fill={pop} />
          <Rect x={16} y={86} width={168} height={12} fill={bg} />
          <Rect x={42} y={80} width={116} height={40} rx={20} fill={ink} />
          {[64, 136].map((x) => (
            <G key={x}>
              <Circle cx={x} cy={100} r={14} fill={second} />
              <Path d={`M${x} 88v24M${x - 10.4} 94l20.800 12M${x + 10.4} 94l-20.800 12`} stroke={ink} strokeWidth={3.5} />
              <Circle cx={x} cy={100} r={5} fill={second} />
            </G>
          ))}
          <Path d="M52 166l8-24h80l8 24z" fill={second} opacity={0.28} />
          <Circle cx={76} cy={154} r={4} fill={bg} />
          <Circle cx={124} cy={154} r={4} fill={bg} />
        </>
      )
    case 'disc':
      return (
        <>
          <Circle cx={100} cy={100} r={96} fill="#fbf7ef" />
          <Path d={wedge(-70, -48, 96)} fill="#ffb3c7" />
          <Path d={wedge(-48, -26, 96)} fill="#ffd98a" />
          <Path d={wedge(-26, -8, 96)} fill="#e9f59a" />
          <Path d={wedge(110, 132, 96)} fill="#ffb3c7" />
          <Path d={wedge(132, 154, 96)} fill="#ffd98a" />
          <Path d={wedge(154, 172, 96)} fill="#e9f59a" />
          <Circle cx={100} cy={100} r={95} fill="none" stroke={ink} strokeWidth={2.5} />
          <Circle cx={100} cy={100} r={36} fill="#e7e0d4" stroke={ink} strokeWidth={1.5} />
          <Circle cx={100} cy={100} r={15} fill={bg} stroke={ink} strokeWidth={2.5} />
        </>
      )
    case 'mp3':
      return (
        <>
          <Rect x={42} y={4} width={122} height={194} rx={18} fill={ink} />
          <Rect x={38} y={2} width={120} height={192} rx={18} fill={pop} />
          <Rect x={50} y={16} width={96} height={66} rx={6} fill={ink} />
          <Path d="M58 70V50M68 70V34M78 70V44M88 70V28M98 70V40M108 70V52M118 70V36M128 70V46M138 70V58" stroke={pop} strokeWidth={6} />
          <Circle cx={98} cy={138} r={43} fill={second} />
          <Circle cx={98} cy={138} r={16} fill={pop} />
          <Path d="M98 101l5 8h-10zM92 170h4v9h-4zM100 170h4v9h-4zM66 138l8-5v10zM130 138l-8-5v10z" fill={ink} />
        </>
      )
    case 'phone':
      return (
        <>
          <Rect x={46} y={0} width={110} height={200} rx={22} fill={ink} />
          <Rect x={53} y={8} width={96} height={184} rx={15} fill={second} />
          <Rect x={63} y={24} width={76} height={76} rx={8} fill={pop} />
          <Circle cx={101} cy={62} r={24} fill={bg} />
          <Path d="M94 50v24l20-12z" fill={ink} />
          <Path d="M64 116h52M64 128h34" stroke={ink} strokeWidth={6} strokeLinecap="round" />
          <Path d="M64 146h74" stroke={ink} strokeWidth={4} opacity={0.3} strokeLinecap="round" />
          <Path d="M64 146h34" stroke={ink} strokeWidth={4} strokeLinecap="round" />
          <Circle cx={98} cy={146} r={6} fill={pop} />
          <Circle cx={101} cy={171} r={12} fill={ink} />
        </>
      )
    case 'headphones':
      return (
        <>
          <Path d="M30 122V96a70 70 0 0 1 140 0v26" fill="none" stroke={ink} strokeWidth={20} />
          <Path d="M46 56a70 70 0 0 1 108 0" fill="none" stroke={pop} strokeWidth={8} strokeLinecap="round" />
          <Rect x={8} y={100} width={50} height={84} rx={23} fill={ink} />
          <Rect x={142} y={100} width={50} height={84} rx={23} fill={ink} />
          <Rect x={12} y={106} width={32} height={72} rx={16} fill={pop} />
          <Rect x={156} y={106} width={32} height={72} rx={16} fill={pop} />
          <Rect x={18} y={114} width={8} height={34} rx={4} fill={second} />
          <Rect x={162} y={114} width={8} height={34} rx={4} fill={second} />
        </>
      )
  }
}

function Backdrop({ object, theme, dark }: { object: EraObject; theme: Theme; dark: boolean }) {
  const night = dim(theme)
  const stripes = dark && object !== 'album' ? [night.surface, night.bg, night.surface, theme.bg] : object === 'album' ? [theme.pop, '#c93b1f', '#fbb03b', theme.second] : [theme.second, theme.bg, theme.second, theme.bg]
  return (
    <Svg width="100%" height="100%" viewBox="0 0 200 200">
      {stripes.map((fill, i) => (
        <Circle key={i} cx={100} cy={100} r={100 - i * 9} fill={fill} />
      ))}
    </Svg>
  )
}

export function EraArt({ era, size, scroll, step }: { era: Era; size: number; scroll: SharedValue<number>; step: number }) {
  const dark = useDark()
  const still = useReducedMotion()
  const spins = SPINS.includes(era.object)
  const turn = useAnimatedStyle(() => {
    const years = still ? 0 : scroll.value / step
    return { transform: [{ rotate: `${spins ? years * 36 : -9 + Math.sin(years * 1.3) * 7}deg` }] }
  })
  return (
    <Animated.View key={era.object} entering={ZoomIn.springify().damping(13)} exiting={ZoomOut.duration(160)} style={[{ width: size, height: size }, styles.still]}>
      <View style={StyleSheet.absoluteFill}>
        <Backdrop object={era.object} theme={era.theme} dark={dark} />
      </View>
      <Animated.View style={[{ margin: size * 0.16, width: size * 0.68, height: size * 0.68 }, turn]}>
        <Svg width="100%" height="100%" viewBox="0 0 200 200">
          <Drawing object={era.object} theme={era.theme} />
        </Svg>
      </Animated.View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({ still: { pointerEvents: 'none' } })
