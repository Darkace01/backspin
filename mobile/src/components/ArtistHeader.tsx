import { Image } from 'expo-image'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, { Extrapolation, interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from '../lib/theme'
import { Cover } from './Cover'
import { GUTTER, RoundButton, T } from './ui'

const NAME = 74
const BAR = 66
const THUMB = 46
const BACK = 46
const SHRUNK = 0.52
const TURN = 0.82

export function useArtistHeader() {
  const { width, height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const photo = Math.min(width, height * 0.52)
  return { width, photo, top: insets.top, full: photo + NAME, bar: insets.top + BAR }
}

export function ArtistHeader({ name, image, scroll, onBack }: { name: string; image?: string; scroll: SharedValue<number>; onBack: () => void }) {
  const theme = useTheme()
  const { width, photo, top, full, bar } = useArtistHeader()
  const travel = full - bar
  const small = THUMB / photo
  const left = GUTTER + BACK + 12
  const under = photo / 2 + TURN * (top + 10 + THUMB / 2 - photo / 2) + (photo + TURN * (THUMB - photo)) / 2 + 6
  const picture = useAnimatedStyle(() => {
    const at = interpolate(scroll.value, [0, travel], [0, 1], Extrapolation.CLAMP)
    const pulled = Math.max(0, -scroll.value)
    const scale = 1 + (small - 1) * at + pulled / photo
    return {
      borderRadius: (at * 14) / scale,
      transform: [
        { translateX: at * (left + THUMB / 2 - width / 2) },
        { translateY: at * (top + 10 + THUMB / 2 - photo / 2) + pulled / 2 },
        { scaleX: scale * (1 + (photo / width - 1) * at) },
        { scaleY: scale },
      ],
    }
  })
  const title = useAnimatedStyle(() => {
    const at = interpolate(scroll.value, [0, travel], [0, 1], Extrapolation.CLAMP)
    return {
      transform: [
        { translateX: interpolate(at, [0, 0.6, 1], [GUTTER, GUTTER, left + THUMB + 12]) },
        { translateY: interpolate(at, [0, TURN, 1], [photo + 12, under, top + 18]) + Math.max(0, -scroll.value) },
        { scale: 1 + (SHRUNK - 1) * at },
      ],
    }
  })
  const edge = useAnimatedStyle(() => ({ opacity: interpolate(scroll.value, [travel - 8, travel + 8], [0, 1], Extrapolation.CLAMP) }))
  return (
    <View pointerEvents="box-none" style={styles.layer}>
      <View pointerEvents="none" style={{ height: bar, backgroundColor: theme.bg }}>
        <Animated.View style={[styles.edge, { backgroundColor: theme.line }, edge]} />
      </View>
      <Animated.View pointerEvents="none" style={[styles.photo, { width, height: photo, backgroundColor: theme.surface }, picture]}>
        {image?.startsWith('data:') ? (
          <View style={{ transform: [{ scale: width / photo }] }}>
            <Cover src={image} size={photo} radius={0} />
          </View>
        ) : (
          image && <Image source={image} style={StyleSheet.absoluteFill} contentFit="cover" transition={220} />
        )}
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.name, { width: width - GUTTER * 2 }, title]}>
        <T kind="title" accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 40, lineHeight: 52 }}>
          {name}
        </T>
      </Animated.View>
      <View style={{ position: 'absolute', left: GUTTER, top: top + 10 }}>
        <RoundButton name="back" label="Back" size={BACK} onPress={onBack} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, right: 0, top: 0 },
  edge: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 1 },
  photo: { position: 'absolute', left: 0, top: 0, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  name: { position: 'absolute', left: 0, top: 0, transformOrigin: 'left top' },
})
