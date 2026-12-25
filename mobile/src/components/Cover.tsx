import { Image } from 'expo-image'
import { memo } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { SvgXml } from 'react-native-svg'
import { useTheme } from '../lib/theme'

const INLINE = 'data:image/svg+xml,'

export const useArtRadius = () => {
  const { width, height } = useWindowDimensions()
  return Math.min(width, height) >= 600 ? 8 : 4
}

export const Cover = memo(function Cover({ src, size }: { src?: string; size: number }) {
  const theme = useTheme()
  const radius = useArtRadius()
  const box = { width: size, height: size, borderRadius: radius, overflow: 'hidden' as const }
  if (!src) return <View style={[box, { backgroundColor: theme.line }]} />
  if (src.startsWith(INLINE)) {
    return (
      <View style={box}>
        <SvgXml xml={decodeURIComponent(src.slice(INLINE.length))} width={size} height={size} />
      </View>
    )
  }
  return <Image source={src} style={box} contentFit="contain" transition={150} recyclingKey={src} />
})
