import { Pressable, StyleSheet, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { haptics } from '../lib/haptics'
import { openSpotify, useSpotifyInstalled } from '../lib/openSpotify'
import { LOGO_HEIGHT, LOGO_PATHS, LOGO_WIDTH } from '../lib/spotifyLogo'
import { useTheme } from '../lib/theme'
import { Button, IconButton } from './ui'

const isDark = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]
  return r * 0.299 + g * 0.587 + b * 0.114 < 128
}

export function SpotifyLogo({ width = 88, ground }: { width?: number; ground?: string }) {
  const theme = useTheme()
  const height = (width * LOGO_HEIGHT) / LOGO_WIDTH
  const fill = isDark(ground ?? theme.bg) ? '#ffffff' : '#000000'
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Spotify" style={{ margin: height / 2 }}>
      <Svg width={width} height={height} viewBox={`0 0 ${LOGO_WIDTH} ${LOGO_HEIGHT}`}>
        {LOGO_PATHS.map((d) => (
          <Path key={d} d={d} fill={fill} />
        ))}
      </Svg>
    </View>
  )
}

export function SpotifyIconLink({ path }: { path: string }) {
  const theme = useTheme()
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel="Open Spotify"
      hitSlop={6}
      onPress={() => {
        haptics.tap()
        openSpotify(path)
      }}
      style={styles.icon}
    >
      <Svg width={24} height={24} viewBox="11 2.5 220.500 220.500">
        <Path d={LOGO_PATHS[0]} fill={isDark(theme.bg) ? '#ffffff' : '#000000'} />
      </Svg>
    </Pressable>
  )
}

export function SpotifyCredit({ path }: { path?: string }) {
  const installed = useSpotifyInstalled()
  return (
    <View style={styles.credit}>
      <SpotifyLogo />
      <Button label={installed ? 'OPEN SPOTIFY' : 'GET SPOTIFY FREE'} icon="link" onPress={() => openSpotify(path)} />
    </View>
  )
}

export function SpotifyLink({ path, name }: { path: string; name: string }) {
  return <IconButton name="link" size={17} width={34} label={`Open ${name} in Spotify`} onPress={() => openSpotify(path)} />
}

const styles = StyleSheet.create({
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  credit: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginLeft: -12 },
})
