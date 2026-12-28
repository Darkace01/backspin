import { router } from 'expo-router'
import { Linking, Pressable, StyleSheet, View } from 'react-native'
import Animated, { FadeInDown, FadeOutDown, LinearTransition, useAnimatedStyle, withTiming } from 'react-native-reanimated'
import { actions, player, useApp, usePlayer } from '../lib/app'
import { haptics } from '../lib/haptics'
import { night, Paint, useTheme } from '../lib/theme'
import { Cover } from './Cover'
import { SpotifyIconLink } from './Spotify'
import { IconButton, T } from './ui'

export function Dock({ bottom }: { bottom: number }) {
  return (
    <Paint value={night}>
    <View style={[styles.dock, { bottom }]} pointerEvents="box-none">
      <ToastView />
      <MiniPlayer />
    </View>
    </Paint>
  )
}

export function ToastView() {
  const theme = useTheme()
  const toast = useApp((s) => s.toast)
  if (!toast) return null
  return (
    <Animated.View
      key={toast.text}
      entering={FadeInDown.springify().damping(18)}
      exiting={FadeOutDown.duration(180)}
      layout={LinearTransition}
      accessibilityLiveRegion="polite"
      style={[styles.toast, { backgroundColor: theme.ink }]}
    >
      <T kind="small" color={theme.bg} style={{ flex: 1 }}>
        {toast.text}
      </T>
      {toast.link && (
        <Pressable onPress={() => void Linking.openURL(toast.link!)} hitSlop={10} accessibilityRole="link">
          <T kind="strong" color={theme.bg} style={{ fontSize: 14, textDecorationLine: 'underline' }}>
            Open
          </T>
        </Pressable>
      )}
      {toast.action && (
        <Pressable
          onPress={() => {
            haptics.tap()
            actions.notify(null)
            toast.action!.run()
          }}
          accessibilityRole="button"
          style={styles.toastAction}
        >
          <T kind="strong" color={theme.bg} style={{ fontSize: 14, textDecorationLine: 'underline' }}>
            {toast.action.label}
          </T>
        </Pressable>
      )}
      <IconButton name="close" size={18} color={theme.bg} label="Dismiss" onPress={() => actions.notify(null)} />
    </Animated.View>
  )
}

function MiniPlayer() {
  const theme = useTheme()
  const track = usePlayer((s) => s.queue[s.index])
  const playing = usePlayer((s) => s.playing)
  const share = usePlayer((s) => (s.duration ? s.position / s.duration : 0))
  const bar = useAnimatedStyle(() => ({ width: withTiming(`${share * 100}%`, { duration: 480 }) }))
  if (!track) return null
  return (
    <Animated.View
      entering={FadeInDown.springify().damping(18)}
      exiting={FadeOutDown}
      layout={LinearTransition}
      style={[styles.mini, { backgroundColor: theme.bg }]}
    >
      <Pressable
        style={styles.miniMain}
        accessibilityRole="button"
        accessibilityLabel={`Now playing ${track.name}. Open player.`}
        onPress={() => {
          haptics.tap()
          router.push('/player')
        }}
      >
        <Cover src={track.album.image} size={46} />
        <View style={{ flex: 1 }}>
          <T kind="strong" numberOfLines={1}>
            {track.name}
          </T>
          <T kind="small" muted numberOfLines={1}>
            {track.artists.map((a) => a.name).join(', ')}
          </T>
        </View>
      </Pressable>
      <SpotifyIconLink path={`track/${track.id}`} />
      <IconButton name={playing ? 'pause' : 'play'} width={38} color={theme.ink} label={playing ? 'Pause' : 'Play'} onPress={player.toggle} />
      <IconButton name="next" width={38} color={theme.ink} label="Next song" onPress={player.next} />
      <Animated.View style={[styles.miniBar, { backgroundColor: theme.pop }, bar]} />
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: 10, right: 10, gap: 8 },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 24, paddingLeft: 20, minHeight: 48 },
  toastAction: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 },
  mini: { flexDirection: 'row', alignItems: 'center', borderRadius: 20, padding: 8, overflow: 'hidden', boxShadow: '0px 6px 20px rgba(0,0,0,0.28)' },
  miniMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 11 },
  miniBar: { position: 'absolute', left: 0, bottom: 0, height: 3 },
})
