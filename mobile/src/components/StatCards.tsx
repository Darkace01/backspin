import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { SEASON_LABEL, type Season } from '../../../shared/seasons'
import type { Ranked, TeamUp } from '../../../shared/stats'
import type { Play, Track } from '../../../shared/types'
import { player } from '../lib/app'
import { haptics } from '../lib/haptics'
import { ERAS, fonts, Paint, useTheme, type Theme } from '../lib/theme'
import { GrowBar } from './Charts'
import { Cover } from './Cover'
import { SpotifyLink } from './Spotify'
import { Button, GUTTER, Icon, T } from './ui'

const number = (n: number) => n.toLocaleString('en')
const short = (n: number) => (n >= 1000 ? `${n / 1000}K` : String(n))
const known = (tracks: (Track | undefined)[]) => tracks.filter((t): t is Track => t !== undefined)
export const paintAt = (index: number): Theme => ERAS[(index * 3 + 3) % ERAS.length]!.theme

export function Rail<Item>({ items, width, render }: { items: Item[]; width: number; render: (item: Item, index: number) => ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToInterval={width + 12}
      decelerationRate="fast"
      onMomentumScrollEnd={haptics.tick}
      style={{ marginHorizontal: -GUTTER }}
      contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 12 }}
    >
      {items.map((item, i) => (
        <Paint key={i} value={paintAt(i)}>
          <Animated.View
            entering={FadeInDown.delay(Math.min(i, 6) * 70).springify().damping(16)}
            style={[styles.card, { width, backgroundColor: paintAt(i).bg }]}
          >
            {render(item, i)}
          </Animated.View>
        </Paint>
      ))}
    </ScrollView>
  )
}

function Disc({ size, label }: { size: number; label: string }) {
  const theme = useTheme()
  const centre = size * 0.62
  return (
    <View style={[styles.disc, { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.ink }]}>
      <View style={[styles.groove, { inset: size * 0.07, borderRadius: size, borderColor: theme.muted }]} />
      <View style={[styles.disc, { width: centre, height: centre, borderRadius: centre / 2, backgroundColor: theme.bg }]}>
        <T numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: fonts.display, fontSize: size * 0.2, lineHeight: size * 0.3 }}>
          {label}
        </T>
      </View>
    </View>
  )
}

export function Milestones({ marks, next, tracks }: { marks: { count: number; play: Play }[]; next: { count: number; left: number; share: number } | null; tracks: Map<string, Track> }) {
  const theme = useTheme()
  return (
    <>
      {next && (
        <View style={[styles.next, { backgroundColor: theme.card }]}>
          <T kind="strong">{`${number(next.left)} plays to number ${number(next.count)}`}</T>
          <GrowBar share={next.share} delay={150} />
        </View>
      )}
      <Rail
        items={marks}
        width={210}
        render={({ count, play }) => {
          const track = tracks.get(play.trackId)
          return (
            <>
              <Disc size={118} label={count === 1 ? '1st' : short(count)} />
              <T kind="small">{count === 1 ? 'First recorded play' : `Play number ${number(count)}`}</T>
              <T kind="strong" numberOfLines={2} style={{ fontSize: 18, lineHeight: 23 }}>
                {play.name}
              </T>
              <T numberOfLines={1}>{play.artist}</T>
              <View style={[styles.row, { marginTop: 'auto' }]}>
                <T kind="small" muted style={{ flex: 1 }}>
                  {new Date(play.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
                </T>
                {play.trackId !== '' && <SpotifyLink path={`track/${play.trackId}`} name={play.name} />}
              </View>
              {track && <Button icon="play" label="Play it" onPress={() => void player.play([track])} />}
            </>
          )
        }}
      />
    </>
  )
}

export function OnThisDay({ days, now, tracks }: { days: { year: number; songs: Ranked[] }[]; now: number; tracks: Map<string, Track> }) {
  const { width } = useWindowDimensions()
  const thisYear = new Date(now).getFullYear()
  return (
    <Rail
      items={days}
      width={Math.min(300, width * 0.76)}
      render={({ year, songs }) => {
        const playable = known(songs.map((s) => tracks.get(s.trackId)))
        const ago = thisYear - year
        return (
          <>
            <View style={styles.row}>
              <T style={{ fontFamily: fonts.display, fontSize: 36, lineHeight: 46, flex: 1 }}>{year}</T>
              <T kind="strong">{ago === 1 ? '1 year ago' : `${ago} years ago`}</T>
            </View>
            {songs.map((song, i) => (
              <View key={song.key} style={styles.row}>
                <Cover src={tracks.get(song.trackId)?.album.image} size={i === 0 ? 72 : 44} />
                <View style={{ flex: 1 }}>
                  <T kind="strong" numberOfLines={i === 0 ? 2 : 1}>
                    {song.name}
                  </T>
                  <T kind="small" numberOfLines={1}>
                    {song.detail}
                  </T>
                </View>
                {song.trackId !== '' && <SpotifyLink path={`track/${song.trackId}`} name={song.name} />}
              </View>
            ))}
            {playable.length > 0 && <Button icon="play" label="Play that day" style={{ marginTop: 'auto' }} onPress={() => void player.play(playable)} />}
          </>
        )
      }}
    />
  )
}

export function TeamUps({ duos }: { duos: TeamUp[] }) {
  return (
    <Rail
      items={duos}
      width={230}
      render={({ names, songs, tracks }) => (
        <>
          <View style={{ flexDirection: 'row', gap: 10, height: 92 }}>
            <Cover src={tracks[0]?.album.image} size={92} />
            {tracks[1] ? <Cover src={tracks[1].album.image} size={92} /> : <Disc size={92} label={String(songs)} />}
          </View>
          <T kind="heading" numberOfLines={2} style={{ fontSize: 20, lineHeight: 26 }}>
            {names[0]}
          </T>
          <T kind="strong" numberOfLines={2}>{`with ${names[1]}`}</T>
          <Button icon="play" label={songs === 1 ? 'Play 1 song' : `Play ${songs} songs`} style={{ marginTop: 'auto' }} onPress={() => void player.play(tracks)} />
        </>
      )}
    />
  )
}

export function SeasonCards({ seasons, tracks }: { seasons: { season: Season; hours: number; artist: Ranked; song: Ranked }[]; tracks: Map<string, Track> }) {
  const theme = useTheme()
  return (
    <View style={styles.grid}>
      {seasons.map(({ season, hours, artist, song }) => (
        <View key={season} style={[styles.tile, { backgroundColor: theme.card }]}>
          <View style={styles.row}>
            <Icon name={season} size={24} color={theme.ink} />
            <T kind="strong" style={{ flex: 1 }}>
              {SEASON_LABEL[season]}
            </T>
            <Cover src={tracks.get(song.trackId)?.album.image} size={34} />
          </View>
          <T kind="heading" numberOfLines={2} style={{ fontSize: 18, lineHeight: 24 }}>
            {artist.name}
          </T>
          <T kind="small" numberOfLines={2}>
            {song.name}
          </T>
          <View style={styles.row}>
            <T kind="small" muted style={{ flex: 1 }}>{`${number(Math.round(hours))} hours`}</T>
            {song.trackId !== '' && <SpotifyLink path={`track/${song.trackId}`} name={song.name} />}
          </View>
        </View>
      ))}
    </View>
  )
}

export function Tiles({ tiles }: { tiles: { label: string; value: string; note?: string }[] }) {
  const theme = useTheme()
  return (
    <View style={styles.grid}>
      {tiles.map(({ label, value, note }) => (
        <View key={label} style={[styles.tile, { backgroundColor: theme.card }]}>
          <T kind="small">{label}</T>
          <T kind="heading" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 25, lineHeight: 33 }}>
            {value}
          </T>
          {note && (
            <T kind="small" muted numberOfLines={2}>
              {note}
            </T>
          )}
        </View>
      ))}
    </View>
  )
}

export function LostFavourites({ songs, tracks }: { songs: (Ranked & { days: number })[]; tracks: Map<string, Track> }) {
  return (
    <View style={{ gap: 12 }}>
      {songs.map((song) => (
        <View key={song.key} style={styles.row}>
          <Cover src={tracks.get(song.trackId)?.album.image} size={50} />
          <View style={{ flex: 1 }}>
            <T kind="strong" numberOfLines={1}>
              {song.name}
            </T>
            <T kind="small" muted numberOfLines={1}>
              {song.detail}
            </T>
          </View>
          <T kind="small">{`${number(song.days)} days ago`}</T>
          {song.trackId !== '' && <SpotifyLink path={`track/${song.trackId}`} name={song.name} />}
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { borderRadius: 30, padding: 18, gap: 10, minHeight: 290 },
  disc: { alignItems: 'center', justifyContent: 'center' },
  groove: { position: 'absolute', borderWidth: 1 },
  next: { borderRadius: 24, padding: 16, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexGrow: 1, flexBasis: '46%', borderRadius: 24, padding: 15, gap: 5 },
})
