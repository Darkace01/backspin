import { useMemo, useState } from 'react'
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, { FadeInDown, FadeOutLeft, LinearTransition } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { readyMixes } from '../../../../shared/mixes'
import { shuffled } from '../../../../shared/tracks'
import type { Track } from '../../../../shared/types'
import { Cover } from '../../components/Cover'
import { PlaylistSheet, type PlaylistDraft } from '../../components/PlaylistSheet'
import { SpotifyCredit } from '../../components/Spotify'
import { TapeArt } from '../../components/TapeArt'
import { TrackRow } from '../../components/TrackRow'
import { Button, Chips, Empty, GUTTER, IconButton, painted, T } from '../../components/ui'
import { actions, player, useApp, usePlayer } from '../../lib/app'
import { ERAS, Paint, paints, useTheme } from '../../lib/theme'
import { useScrollTicks } from '../../lib/useScrollTicks'

const minutes = (tracks: Track[]) => tracks.reduce((sum, t) => sum + t.durationMs, 0) / 60_000

export default painted(paints.mixtape, function Mixtape() {
  const ticks = useScrollTicks()
  const { width } = useWindowDimensions()
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const mixtape = useApp((s) => s.mixtape)
  const playing = usePlayer((s) => s.playing && mixtape.some((t) => t.id === s.queue[s.index]?.id))
  const liked = useApp((s) => s.liked)
  const plays = useApp((s) => s.plays)
  const hemisphere = useApp((s) => s.hemisphere)
  const [tape, setTape] = useState('90')
  const [draft, setDraft] = useState<PlaylistDraft | null>(null)
  const [round, setRound] = useState(0)
  const [now] = useState(() => Date.now())
  const mixes = useMemo(() => readyMixes(liked, plays, hemisphere, now), [hemisphere, liked, now, plays, round])
  const side = Number(tape) / 2

  const { sideA, sideB, over } = useMemo(() => {
    const a: Track[] = []
    const b: Track[] = []
    const rest: Track[] = []
    for (const track of mixtape) {
      if (b.length === 0 && rest.length === 0 && minutes([...a, track]) <= side) a.push(track)
      else if (rest.length === 0 && minutes([...b, track]) <= side) b.push(track)
      else rest.push(track)
    }
    return { sideA: a, sideB: b, over: rest }
  }, [mixtape, side])

  const move = (index: number, by: number) => {
    const next = [...mixtape]
    const [track] = next.splice(index, 1)
    next.splice(index + by, 0, track!)
    actions.setMixtape(next)
  }

  const heading = (index: number) => {
    if (index === 0 && sideA.length) return 'Side A'
    if (index === sideA.length && sideB.length) return 'Side B'
    if (index === sideA.length + sideB.length && over.length) return "Won't fit on this tape"
    return null
  }

  return (
    <ScrollView {...ticks} contentContainerStyle={{ paddingTop: insets.top + 18, paddingBottom: 170, gap: 14 }}>
      <View style={styles.head}>
        <T kind="title" accessibilityRole="header">
          Mixtape
        </T>
        <View style={{ alignItems: 'center', transform: [{ rotate: '-2deg' }], paddingVertical: 8 }}>
          <TapeArt
            width={Math.min(380, width - GUTTER * 2 - 8)}
            title={mixtape.length ? `My mixtape, C${tape}` : 'Blank tape'}
            sideA={minutes(sideA) / side}
            sideB={minutes(sideB) / side}
            spinning={playing}
          />
        </View>
        <T muted>A temporary playlist. It stays here until you clear it or save it to Spotify.</T>
        <SpotifyCredit />
        {mixtape.length === 0 ? (
          <Empty>Your tape is blank. Swipe any song to the left to add it, or start from a ready-made mix below.</Empty>
        ) : (
          <>
            <View style={styles.actions}>
              <Button primary icon="play" label="Play" onPress={() => void player.play(mixtape)} />
              <Button label="Shuffle order" onPress={() => actions.setMixtape(shuffled(mixtape))} />
              <Button label="Save" onPress={() => setDraft({ name: 'My mixtape', description: 'Made with Backspin.', tracks: mixtape })} />
              <Button label="Clear" onPress={() => actions.setMixtape([])} />
            </View>
            <Chips value={tape} onChange={setTape} options={['60', '90', '120'].map((t) => ({ value: t, label: `C${t}` }))} />
            <T kind="strong">
              Side A: {Math.round(minutes(sideA))} of {side} min. Side B: {Math.round(minutes(sideB))} of {side} min.
            </T>
          </>
        )}
      </View>

      {mixtape.length > 0 && (
        <View>
          {mixtape.map((track, i) => (
            <Animated.View key={track.id} layout={LinearTransition.springify().damping(20)} entering={i < 12 ? FadeInDown.delay(i * 25) : undefined} exiting={FadeOutLeft}>
              {heading(i) && (
                <T kind="heading" style={styles.side}>
                  {heading(i)}
                </T>
              )}
              <TrackRow
                track={track}
                tracks={mixtape}
                index={i}
                accent={theme.accent}
                note=""
                trailing={
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: -4 }}>
                    <View>
                    <IconButton name="up" size={20} width={38} height={34} label={`Move ${track.name} up`} disabled={i === 0} onPress={() => move(i, -1)} />
                    <IconButton name="down" size={20} width={38} height={34} label={`Move ${track.name} down`} disabled={i === mixtape.length - 1} onPress={() => move(i, 1)} />
                    </View>
                    <IconButton name="close" size={18} label={`Remove ${track.name}`} onPress={() => actions.setMixtape(mixtape.filter((_, n) => n !== i))} />
                  </View>
                }
              />
            </Animated.View>
          ))}
        </View>
      )}

      {mixes.length > 0 && (
        <View style={[styles.head, { paddingTop: 10 }]}>
          <T kind="heading">Ready-made mixes</T>
          <Button label="Deal new songs" icon="dice" style={{ alignSelf: 'flex-start' }} onPress={() => setRound(round + 1)} />
          {mixes.map((mix, i) => (
            <Paint key={`${mix.id}-${round}`} value={ERAS[(i * 3 + 1) % ERAS.length]!.theme}>
            <Animated.View entering={FadeInDown.delay(i * 60).springify().damping(17)} style={[styles.mix, { backgroundColor: ERAS[(i * 3 + 1) % ERAS.length]!.theme.bg }]}>
              <View style={styles.fan}>
                {mix.tracks.slice(0, 3).map((t) => (
                  <Cover key={t.id} src={t.album.image} size={72} />
                ))}
              </View>
              <T kind="heading">{mix.name}</T>
              <T>{mix.description}</T>
              <T kind="small">
                {mix.tracks.slice(0, 3).map((t) => t.artists[0]?.name).join(', ')} and more, {mix.tracks.length} songs
              </T>
              <View style={[styles.actions, { paddingTop: 6 }]}>
                <Button primary icon="play" label="Play" onPress={() => void player.play(mix.tracks)} />
                <Button label="Save" onPress={() => setDraft({ name: mix.name, description: `${mix.description} Made with Backspin.`, tracks: mix.tracks })} />
              </View>
            </Animated.View>
            </Paint>
          ))}
        </View>
      )}
      <PlaylistSheet draft={draft} onClose={() => setDraft(null)} />
    </ScrollView>
  )
})

const styles = StyleSheet.create({
  head: { paddingHorizontal: GUTTER, gap: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  side: { paddingHorizontal: GUTTER, paddingTop: 14, paddingBottom: 6 },
  mix: { borderRadius: 30, padding: 20, gap: 6 },
  fan: { flexDirection: 'row', gap: 8, paddingVertical: 8 },
})
