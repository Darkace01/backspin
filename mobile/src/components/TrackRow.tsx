import { router } from 'expo-router'
import { memo, useRef, type ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import ReanimatedSwipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable'
import Animated, { interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated'
import type { IconName } from '../../../shared/icons'
import { trackSongKey } from '../../../shared/tracks'
import type { Track } from '../../../shared/types'
import { actions, player, useApp, usePlayer } from '../lib/app'
import { haptics } from '../lib/haptics'
import { useTheme } from '../lib/theme'
import { Cover } from './Cover'
import { Equaliser } from './Equaliser'
import { SpotifyLink } from './Spotify'
import { GUTTER, Icon, IconButton, T } from './ui'

export const ROW_HEIGHT = 70
const OPEN = 76

function SwipeAction({
  progress,
  icon,
  color,
  side,
  label,
}: {
  progress: SharedValue<number>
  icon: IconName
  color: string
  side: 'left' | 'right'
  label: string
}) {
  const theme = useTheme()
  const reveal = useAnimatedStyle(() => ({ opacity: progress.value > 0.02 ? 1 : 0 }))
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.4, 1], [0, 0.6, 1], 'clamp'),
    transform: [{ scale: interpolate(progress.value, [0, 1], [0.5, 1], 'clamp') }],
  }))
  return (
    <Animated.View style={[styles.action, { backgroundColor: color, alignItems: side === 'left' ? 'flex-start' : 'flex-end' }, reveal]}>
      <Animated.View style={[{ alignItems: 'center', width: 48 }, style]}>
        <Icon name={icon} color={theme.onAccent} />
        <T kind="small" color={theme.onAccent}>
          {label}
        </T>
      </Animated.View>
    </Animated.View>
  )
}

export const TrackRow = memo(function TrackRow({
  track,
  tracks,
  index,
  accent,
  note,
  trailing,
  onPlay,
}: {
  track: Track
  tracks?: Track[]
  index?: number
  accent: string
  note?: string
  trailing?: ReactNode
  onPlay?: (track: Track) => void
}) {
  const theme = useTheme()
  const swipe = useRef<SwipeableMethods>(null)
  const liked = useApp((s) => s.likedIds.has(track.id))
  const count = useApp((s) => s.counts.get(trackSongKey(track)) ?? 0)
  const current = usePlayer((s) => s.queue[s.index]?.id === track.id)
  const playing = usePlayer((s) => s.playing && s.queue[s.index]?.id === track.id)

  const like = () => {
    haptics.success()
    void actions.toggleLike(track)
  }
  const tape = () => {
    haptics.success()
    actions.addToMixtape([track])
  }
  const [lead, ...guests] = track.artists
  const byline = `${lead?.name ?? ''}${guests.length ? ` feat. ${guests.map((g) => g.name).join(', ')}` : ''}`
  const detail = note ?? (count > 0 ? `${count} ${count === 1 ? 'play' : 'plays'}` : track.releaseDate.slice(0, 4))

  return (
    <ReanimatedSwipeable
      ref={swipe}
      friction={1.4}
      leftThreshold={OPEN * 0.8}
      rightThreshold={OPEN * 0.8}
      overshootFriction={8}
      dragOffsetFromLeft={18}
      dragOffsetFromRight={-18}
      renderLeftActions={(progress) => (
        <SwipeAction progress={progress} icon="heart" side="left" color={theme.ink} label={liked ? 'Unlike' : 'Like'} />
      )}
      renderRightActions={(progress) => <SwipeAction progress={progress} icon="plus" side="right" color={theme.ink} label="Tape" />}
      onSwipeableWillOpen={(direction) => {
        if (direction === 'right') like()
        else tape()
        swipe.current?.close()
      }}
    >
      <View style={styles.row}>
        <Pressable
          onPress={() => {
            haptics.tap()
            if (current) player.toggle()
            else if (onPlay) onPlay(track)
            else void player.play(tracks ?? [track], index ?? 0)
          }}
          onLongPress={() => {
            if (!lead?.id) return
            haptics.thump()
            router.push(`/artist/${lead.id}`)
          }}
          accessibilityRole="button"
          accessibilityLabel={`${track.name}, ${byline}`}
          accessibilityHint="Plays the song. Long press to open the artist."
          accessibilityActions={[
            { name: 'like', label: liked ? 'Unlike' : 'Like' },
            { name: 'tape', label: 'Add to mixtape' },
          ]}
          onAccessibilityAction={(event) => (event.nativeEvent.actionName === 'like' ? like() : tape())}
          style={({ pressed }) => [styles.press, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Cover src={track.album.image} size={52} />
          <View style={styles.main}>
            <View style={styles.line}>
              {current && <Equaliser playing={playing} color={accent} />}
              <T kind="strong" numberOfLines={1} color={current ? accent : undefined} style={{ flexShrink: 1 }}>
                {track.name}
              </T>
            </View>
            <T kind="small" muted numberOfLines={1}>
              {track.explicit ? 'E  ' : ''}
              {detail ? `${detail} · ` : ''}
              {byline}
            </T>
          </View>
        </Pressable>
        <SpotifyLink path={`track/${track.id}`} name={track.name} />
        {trailing ?? (
          <IconButton
            name="heart"
            outline={!liked}
            color={liked ? accent : undefined}
            label={liked ? 'Unlike' : 'Like'}
            size={20}
            onPress={() => void actions.toggleLike(track)}
          />
        )}
      </View>
    </ReanimatedSwipeable>
  )
})

const styles = StyleSheet.create({
  row: { height: ROW_HEIGHT, flexDirection: 'row', alignItems: 'center', paddingLeft: GUTTER, paddingRight: 8 },
  press: { flex: 1, height: '100%', flexDirection: 'row', alignItems: 'center', gap: 12 },
  main: { flex: 1, minWidth: 0 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  action: { width: OPEN, justifyContent: 'center', paddingHorizontal: 14 },
})
