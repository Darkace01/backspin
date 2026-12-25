import { router } from 'expo-router'
import { useState } from 'react'
import { Linking, StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from 'react-native'
import Animated, { FadeIn, FadeInRight, useAnimatedStyle, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { releaseYear } from '../../../shared/seasons'
import { spotifyLink } from '../../../shared/spotify'
import { duration } from '../../../shared/tracks'
import { ToastView } from '../components/Dock'
import { SleeveSwipe } from '../components/SleeveSwipe'
import { Button, Empty, GUTTER, IconButton, RoundButton, T } from '../components/ui'
import { actions, player, useApp, usePlayer } from '../lib/app'
import { haptics } from '../lib/haptics'
import { useShade } from '../lib/mode'
import { eraOf, Paint, paints } from '../lib/theme'

export default function Player() {
  const insets = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const track = usePlayer((s) => s.queue[s.index])
  const theme = useShade(track ? eraOf(releaseYear(track.releaseDate)).theme : paints.settings)
  const following = usePlayer((s) => s.queue[s.index + 1])
  const playing = usePlayer((s) => s.playing)
  const position = usePlayer((s) => s.position)
  const length = usePlayer((s) => s.duration)
  const shuffle = usePlayer((s) => s.shuffle)
  const device = usePlayer((s) => s.device)
  const liked = useApp((s) => (track ? s.likedIds.has(track.id) : false))
  const [scratch, setScratch] = useState<number | null>(null)
  const [barWidth, setBarWidth] = useState(1)
  const accent = theme.ink
  const clamp = (ms: number) => Math.min(length, Math.max(0, ms))
  const shown = scratch ?? position
  const bar = useAnimatedStyle(() => ({ width: withTiming(`${length ? (shown / length) * 100 : 0}%`, { duration: scratch === null ? 450 : 60 }) }))
  const cover = Math.min(width - GUTTER * 2, Math.max(130, height - insets.top - insets.bottom - 410))

  const drag = (event: GestureResponderEvent) => setScratch(clamp((event.nativeEvent.locationX / barWidth) * length))
  const drop = () => {
    if (scratch !== null) player.seek(scratch)
    setScratch(null)
    haptics.tap()
  }

  return (
    <Paint value={theme}>
    <View style={[styles.screen, { backgroundColor: theme.bg, paddingTop: insets.top + 6, paddingBottom: insets.bottom + 18 }]}>
      <View style={styles.top}>
        <IconButton name="down" color={theme.ink} size={26} label="Close player" onPress={() => router.back()} />
        <T kind="small" muted>
          {device ? `Playing on ${device}` : 'Now playing'}
        </T>
        <View style={{ width: 44 }} />
      </View>
      {!track ? (
        <Empty>Nothing is playing. Pick a song to start.</Empty>
      ) : (
        <>
          <SleeveSwipe id={track.id} image={track.album.image} size={cover} playing={playing} onNext={player.next} onPrevious={player.previous} />
          <Animated.View key={track.id} entering={FadeInRight.duration(260)} style={styles.track}>
            <View style={{ flex: 1 }}>
              <T kind="title" numberOfLines={2} style={{ fontSize: 28, lineHeight: 35 }}>
                {track.name}
              </T>
              <T muted numberOfLines={1}>
                {track.artists.map((a) => a.name).join(', ')}
              </T>
            </View>
            <IconButton
              name="heart"
              size={26}
              outline={!liked}
              color={liked ? accent : undefined}
              label={liked ? 'Unlike' : 'Like'}
              onPress={() => {
                haptics.success()
                void actions.toggleLike(track)
              }}
            />
          </Animated.View>
          <View style={{ gap: 4 }}>
            <View
              style={styles.seek}
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel="Position in song"
              accessibilityValue={{ text: `${duration(shown)} of ${duration(length)}` }}
              accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
              onAccessibilityAction={(e) => player.seek(position + (e.nativeEvent.actionName === 'increment' ? 10_000 : -10_000))}
              onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
              onStartShouldSetResponder={() => true}
              onMoveShouldSetResponder={() => true}
              onResponderGrant={drag}
              onResponderMove={drag}
              onResponderRelease={drop}
              onResponderTerminate={() => setScratch(null)}
            >
              <View style={[styles.track2, { backgroundColor: theme.raised }]}>
                <Animated.View style={[{ height: 12, borderRadius: 6, backgroundColor: accent }, bar]} />
              </View>
            </View>
            <View style={styles.times}>
              <T kind="small" muted style={styles.figures}>
                {duration(shown)}
              </T>
              <T kind="small" muted style={styles.figures}>
                {duration(length)}
              </T>
            </View>
          </View>
          <View style={styles.controls}>
            <RoundButton size={48} name="shuffle" on={shuffle} label={shuffle ? 'Turn shuffle off' : 'Turn shuffle on'} onPress={player.toggleShuffle} />
            <IconButton name="previous" size={32} color={theme.ink} label="Previous song" onPress={player.previous} />
            <RoundButton filled size={82} name={playing ? 'pause' : 'play'} label={playing ? 'Pause' : 'Play'} onPress={player.toggle} />
            <IconButton name="next" size={32} color={theme.ink} label="Next song" onPress={player.next} />
            <RoundButton size={48} name="plus" label="Add to mixtape" onPress={() => actions.addToMixtape([track])} />
          </View>
          <View style={styles.foot}>
            <T kind="small" muted numberOfLines={1} style={{ flex: 1 }}>
              {following ? `Next: ${following.name}` : 'Last song in the queue'}
            </T>
            {spotifyLink(track) && (
              <Animated.View entering={FadeIn}>
                <Button label="Open in Spotify" icon="link" onPress={() => void Linking.openURL(spotifyLink(track)!)} />
              </Animated.View>
            )}
          </View>
        </>
      )}
      <ToastView />
    </View>
    </Paint>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden', paddingHorizontal: GUTTER, justifyContent: 'space-between', gap: 10 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginHorizontal: -10 },
  track: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  seek: { height: 30, justifyContent: 'center' },
  track2: { height: 12, borderRadius: 6, overflow: 'hidden', pointerEvents: 'none' },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  figures: { fontVariant: ['tabular-nums'] },
  controls: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
})
