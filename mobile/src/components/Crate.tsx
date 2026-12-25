import { useState } from 'react'
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, {
  Extrapolation,
  FadeInRight,
  interpolate,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import type { Track } from '../../../shared/types'
import { actions, player, useApp, usePlayer } from '../lib/app'
import { haptics } from '../lib/haptics'
import { useTheme } from '../lib/theme'
import { Cover } from './Cover'
import { GUTTER, RoundButton, T } from './ui'

function Sleeve({ track, index, size, scroll, onPress }: { track: Track; index: number; size: number; scroll: SharedValue<number>; onPress: () => void }) {
  const style = useAnimatedStyle(() => {
    const offset = index - scroll.value / size
    return {
      transform: [
        { perspective: 700 },
        { rotateY: `${interpolate(offset, [-1, 0, 1], [38, 0, -38], Extrapolation.CLAMP)}deg` },
        { scale: interpolate(Math.abs(offset), [0, 1], [1, 0.84], Extrapolation.CLAMP) },
      ],
    }
  })
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Play ${track.name}, ${track.artists[0]?.name ?? ''}`}>
      <Animated.View style={[styles.sleeve, style]}>
        <Cover src={track.album.image} size={size} radius={14} />
      </Animated.View>
    </Pressable>
  )
}

export function Crate({ tracks, count, onNearEnd }: { tracks: Track[]; count: number; onNearEnd?: () => void }) {
  const theme = useTheme()
  const { width } = useWindowDimensions()
  const size = Math.min(260, width * 0.6)
  const scroll = useSharedValue(0)
  const [front, setFront] = useState(0)
  const shown = tracks.slice(0, count)
  const last = shown.length - 1
  const track = shown[Math.min(front, last)]!
  const liked = useApp((s) => s.likedIds.has(track.id))
  const playing = usePlayer((s) => s.playing && s.queue[s.index]?.id === track.id)
  const loaded = usePlayer((s) => s.queue[s.index]?.id)

  const flipped = (index: number) => {
    haptics.tick()
    setFront(index)
    if (index >= last - 3) onNearEnd?.()
  }
  const onScroll = useAnimatedScrollHandler((event) => {
    scroll.value = event.contentOffset.x
  })
  useAnimatedReaction(
    () => Math.min(last, Math.max(0, Math.round(scroll.value / size))),
    (index, previous) => {
      if (previous !== null && index !== previous) scheduleOnRN(flipped, index)
    },
  )
  const play = (index: number) => {
    haptics.tap()
    if (loaded === tracks[index]!.id) player.toggle()
    else void player.play(tracks, index)
  }

  return (
    <Animated.View entering={FadeInRight.duration(280)} style={styles.crate}>
      <Animated.ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={size}
        decelerationRate="fast"
        scrollEventThrottle={16}
        onScroll={onScroll}
        contentContainerStyle={{ paddingHorizontal: (width - size) / 2 }}
      >
        {shown.map((item, i) => (
          <Sleeve key={item.id} track={item} index={i} size={size} scroll={scroll} onPress={() => play(i)} />
        ))}
      </Animated.ScrollView>
      <View style={styles.caption}>
        <RoundButton name="heart" on={liked} label={liked ? 'Unlike' : 'Like'} onPress={() => void actions.toggleLike(track)} />
        <View style={styles.words}>
          <T kind="heading" numberOfLines={1} style={{ textAlign: 'center' }}>
            {track.name}
          </T>
          <T numberOfLines={1} color={theme.muted} style={{ textAlign: 'center' }}>
            {track.artists.map((a) => a.name).join(', ')}
          </T>
        </View>
        <RoundButton name={playing ? 'pause' : 'play'} on={loaded === track.id} label={playing ? 'Pause' : 'Play'} onPress={() => play(Math.min(front, last))} />
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  crate: { gap: 16, paddingBottom: 18 },
  sleeve: { borderRadius: 14, boxShadow: '0px 8px 18px rgba(30,5,10,0.28)' },
  caption: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: GUTTER },
  words: { flex: 1, minWidth: 0 },
})
