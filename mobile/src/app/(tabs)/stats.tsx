import * as Sharing from 'expo-sharing'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type HostInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { captureRef } from 'react-native-view-shot'
import {
  bySeason,
  clock,
  collaborations,
  counted,
  decades,
  duringMoment,
  facts,
  habits,
  hoursOf,
  listenerType,
  lostFavourites,
  milestones,
  monthly,
  nextMilestone,
  onThisDay,
  previousPeriod,
  streaks,
  topAlbums,
  topArtists,
  topSongs,
  type Moment,
  type Ranked,
} from '../../../../shared/stats'
import type { Track } from '../../../../shared/types'
import { ColumnChart, GrowBar, ListeningClock, useCountUp } from '../../components/Charts'
import { Cover } from '../../components/Cover'
import { PlaylistSheet, type PlaylistDraft } from '../../components/PlaylistSheet'
import { SpotifyCredit, SpotifyLink, SpotifyLogo } from '../../components/Spotify'
import { LostFavourites, Milestones, OnThisDay, Rail, SeasonCards, TeamUps, Tiles } from '../../components/StatCards'
import { Button, Chips, Empty, GUTTER, painted, T } from '../../components/ui'
import { actions, player, useApp } from '../../lib/app'
import { haptics } from '../../lib/haptics'
import { fonts, paints, useTheme } from '../../lib/theme'
import { useScrollTicks } from '../../lib/useScrollTicks'

const DAY = 86_400_000
const number = (n: number) => n.toLocaleString('en')
const percent = (share: number) => `${Math.round(share * 100)}%`
const longDate = (at: number) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
const span = (hours: number) => (hours < 1 ? `${Math.round(hours * 60)} min` : `${number(Math.round(hours * 10) / 10)} hours`)
type RankKind = 'artists' | 'songs' | 'albums'

export default painted(paints.stats, function Stats() {
  const theme = useTheme()
  const hemisphere = useApp((s) => s.hemisphere)
  const ticks = useScrollTicks()
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const plays = useApp((s) => s.plays)
  const tracks = useApp((s) => s.tracks)
  const liked = useApp((s) => s.liked)
  const [now] = useState(() => Date.now())
  const [period, setPeriod] = useState('all')
  const [moment, setMoment] = useState<Moment>('any')
  const [measure, setMeasure] = useState<'plays' | 'time'>('plays')
  const [more, setMore] = useState(false)
  const [ranking, setRanking] = useState<RankKind>('artists')
  const [draft, setDraft] = useState<PlaylistDraft | null>(null)
  const card = useRef<HostInstance>(null)

  const years = useMemo(() => [...new Set(plays.map((p) => new Date(p.at).getFullYear()))].sort((a, b) => b - a), [plays])
  const inPeriod = useMemo(() => {
    if (period === 'all') return plays
    if (period.startsWith('last')) return plays.filter((p) => p.at >= now - Number(period.slice(4)) * DAY)
    return plays.filter((p) => new Date(p.at).getFullYear() === Number(period))
  }, [now, period, plays])
  const chosen = useMemo(() => duringMoment(inPeriod, moment), [inPeriod, moment])
  const stats = useMemo(
    () => ({
      artists: topArtists(chosen),
      songs: topSongs(chosen),
      albums: topAlbums(chosen),
      hours: Math.round(chosen.reduce((sum, p) => sum + p.ms, 0) / 3_600_000),
      count: counted(chosen).length,
      grid: clock(chosen),
      months: monthly(chosen),
      facts: facts(chosen, plays, now),
      habits: habits(chosen, plays),
      seasons: bySeason(chosen, hemisphere),
    }),
    [chosen, hemisphere, now, plays],
  )
  const type = useMemo(() => listenerType(inPeriod), [inPeriod])
  const change = useMemo(() => {
    const before = previousPeriod(plays, period, now)
    if (!before) return null
    const was = hoursOf(duringMoment(before, moment))
    return was < 1 ? null : { was, share: hoursOf(chosen) / was - 1 }
  }, [chosen, moment, now, period, plays])
  const lost = useMemo(() => lostFavourites(plays, now), [now, plays])
  const next = useMemo(() => nextMilestone(plays), [plays])
  const streak = useMemo(() => streaks(plays, now), [now, plays])
  const today = useMemo(() => onThisDay(plays, now), [now, plays])
  const marks = useMemo(() => milestones(plays).reverse(), [plays])
  const duos = useMemo(() => collaborations(liked).slice(0, 12), [liked])
  const ages = useMemo(() => decades(chosen, tracks), [chosen, tracks])
  const hours = useCountUp(stats.hours)

  useEffect(() => {
    void actions.hydrate(
      [
        ...marks.map((m) => m.play.trackId),
        ...today.flatMap((d) => d.songs.map((s) => s.trackId)),
        ...lost.map((s) => s.trackId),
      ].filter(Boolean),
    )
  }, [lost, marks, today])

  useEffect(() => {
    void actions.hydrate(stats.songs.slice(0, 200).map((s) => s.trackId))
  }, [stats.songs])

  const share = async () => {
    try {
      const uri = await captureRef(card, { format: 'png', quality: 1 })
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share your stats' })
    } catch (error) {
      actions.fail(error)
    }
  }

  if (plays.length === 0) {
    return (
      <View style={{ paddingTop: insets.top + 18, paddingHorizontal: GUTTER, gap: 18 }}>
        <T kind="title">Your listening</T>
        <Empty>Nothing recorded yet. Play something on Spotify, or import your full history in Settings.</Empty>
      </View>
    )
  }

  const items = measure === 'plays' ? stats[ranking] : [...stats[ranking]].sort((a, b) => b.ms - a.ms)
  const size = (item: Ranked) => (measure === 'plays' ? item.plays : item.ms)
  const { habits: habit } = stats
  const tiles = [
    { label: 'On a listening day', value: span(habit.minutesPerDay / 60), note: `${number(habit.daysListened)} days with music` },
    ...(habit.biggestDay ? [{ label: 'Biggest day', value: span(habit.biggestDay.hours), note: `${longDate(habit.biggestDay.at)}, mostly ${habit.biggestDay.song}` }] : []),
    ...(habit.longestSession ? [{ label: 'Longest session', value: span(habit.longestSession.hours), note: `${habit.longestSession.songs} songs on ${longDate(habit.longestSession.at)}` }] : []),
    { label: 'Repeat plays', value: percent(habit.repeatShare), note: 'Songs you had already played' },
    { label: 'New artists', value: number(habit.newArtists), note: period === 'all' ? 'Everyone in your history' : 'First heard in this period' },
    { label: 'Played just once', value: number(habit.oneOffs), note: 'Songs that got one chance' },
    ...(habit.skipShare === null ? [] : [{ label: 'Skipped', value: percent(habit.skipShare), note: 'From your imported history' }]),
    ...(ages.averageYear ? [{ label: 'Average release year', value: String(ages.averageYear) }] : []),
  ]
  const lostTracks = lost.map((s) => tracks.get(s.trackId)).filter((t): t is Track => t !== undefined)
  const factWidth = Math.min(300, width * 0.74)
  const songTracks = stats.songs
    .slice(0, 50)
    .map((s) => tracks.get(s.trackId))
    .filter((t): t is Track => t !== undefined)

  return (
    <ScrollView {...ticks} contentContainerStyle={[styles.page, { paddingTop: insets.top + 18 }]}>
      <T kind="title" accessibilityRole="header">
        Your listening
      </T>
      <SpotifyCredit />
      <Chips
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'all', label: 'All time' },
          { value: 'last7', label: 'Last 7 days' },
          { value: 'last28', label: 'Last 4 weeks' },
          { value: 'last91', label: 'Last 3 months' },
          { value: 'last182', label: 'Last 6 months' },
          ...years.map((y) => ({ value: String(y), label: String(y) })),
        ]}
      />

      <Chips
        value={moment}
        onChange={setMoment}
        options={[
          { value: 'any', label: 'Any time' },
          { value: 'morning', label: 'Mornings' },
          { value: 'afternoon', label: 'Afternoons' },
          { value: 'evening', label: 'Evenings' },
          { value: 'night', label: 'After midnight' },
          { value: 'weekday', label: 'Weekdays' },
          { value: 'weekend', label: 'Weekends' },
        ]}
      />

      {chosen.length === 0 ? (
        <Empty>Nothing recorded in this period.</Empty>
      ) : (
        <>
          <View ref={card} collapsable={false} style={[styles.hero, { backgroundColor: paints.stats.pop }]}>
            <View style={styles.rings}>
              {[0, 1, 2, 3].map((ring) => (
                <View key={ring} style={[styles.ring, { inset: ring * 26, backgroundColor: ring % 2 ? paints.stats.pop : paints.stats.bg }]} />
              ))}
            </View>
            <T adjustsFontSizeToFit numberOfLines={1} color={paints.stats.second} style={styles.hours} accessibilityLabel={`${stats.hours} hours of music`}>
              {number(hours)}
            </T>
            <T kind="heading" color={paints.stats.second}>
              hours of music
            </T>
            <View style={styles.figures}>
              {[
                ['Plays', stats.count],
                ['Songs', stats.songs.length],
                ['Artists', stats.artists.length],
                ['Day streak', streak.current],
                ['Best streak', streak.longest],
              ].map(([label, value]) => (
                <View key={label} style={[styles.figure, { backgroundColor: paints.stats.bg }]}>
                  <T kind="heading" color={paints.stats.ink}>{number(value as number)}</T>
                  <T kind="small" color={paints.stats.ink}>{label}</T>
                </View>
              ))}
            </View>
            {stats.artists[0] && (
              <T kind="strong" color={paints.stats.second}>
                Most played: <T kind="strong" color={paints.stats.second}>{stats.artists[0].name}</T>
              </T>
            )}
            <View style={{ marginLeft: -12 }}>
              <SpotifyLogo ground={paints.stats.pop} />
            </View>
            <T kind="small" color={paints.stats.second}>
              Backspin
            </T>
          </View>
          <Button label="Share this card" icon="link" onPress={() => void share()} />

          {change && (
            <View style={[styles.note, { backgroundColor: theme.card }]}>
              <T kind="heading">{change.share === 0 ? 'Same as before' : `${percent(Math.abs(change.share))} ${change.share > 0 ? 'more' : 'less'} music`}</T>
              <T muted>{`${span(hoursOf(chosen))} now, ${span(change.was)} in the same stretch before.`}</T>
            </View>
          )}

          {type && moment === 'any' && (
            <View style={[styles.type, { backgroundColor: paints.mixtape.bg }]}>
              <T kind="strong" color={paints.mixtape.ink}>
                You are a
              </T>
              <T kind="title" color={paints.mixtape.ink} numberOfLines={1} adjustsFontSizeToFit>
                {type.name}
              </T>
              <T color={paints.mixtape.ink}>{type.reason}</T>
            </View>
          )}

          <View style={styles.section}>
            <T kind="heading">Your habits</T>
            <Tiles tiles={tiles} />
          </View>

          {stats.facts.length > 0 && (
            <View style={styles.section}>
              <T kind="heading">Things you might not know</T>
              <Rail
                key={`${period}-${moment}`}
                items={stats.facts}
                width={factWidth}
                render={(fact) => {
                  const track = fact.trackId ? tracks.get(fact.trackId) : undefined
                  return (
                    <>
                      <T kind="strong">{fact.title}</T>
                      <T kind="heading" style={{ fontSize: 25, lineHeight: 32 }}>
                        {fact.headline}
                      </T>
                      <T>{fact.body}</T>
                      {track && <Button icon="play" label="Play it" style={{ alignSelf: 'flex-start', marginTop: 'auto' }} onPress={() => void player.play([track])} />}
                    </>
                  )
                }}
              />
            </View>
          )}

          <View style={styles.section}>
            <T kind="heading">Your top</T>
            <Chips
              value={ranking}
              onChange={setRanking}
              options={[
                { value: 'artists', label: 'Artists' },
                { value: 'songs', label: 'Songs' },
                { value: 'albums', label: 'Albums' },
              ]}
            />
            <Chips
              value={measure}
              onChange={setMeasure}
              options={[
                { value: 'plays', label: 'By plays' },
                { value: 'time', label: 'By time' },
              ]}
            />
            <View key={`${ranking}-${period}-${moment}-${measure}`}>
              {items.slice(0, more ? 50 : 10).map((item, i) => (
                <RankRow key={item.key} item={item} index={i} share={size(item) / size(items[0]!)} value={measure === 'plays' ? number(item.plays) : span(item.ms / 3_600_000)} cover={ranking === 'artists' ? null : tracks.get(item.trackId)?.album.image} track={ranking === 'songs' ? tracks.get(item.trackId) : undefined} />
              ))}
            </View>
            {items.length > 10 && <Button label={more ? 'Show fewer' : 'Show the top 50'} onPress={() => setMore(!more)} />}
            {songTracks.length > 0 && (
              <Button
                label="Make a playlist of my top songs"
                onPress={() => setDraft({ name: 'My most played', description: 'My most played songs. Made with Backspin.', tracks: songTracks })}
              />
            )}
          </View>

          {stats.seasons.length > 1 && (
            <View style={styles.section}>
              <T kind="heading">Your sound by season</T>
              <SeasonCards seasons={stats.seasons} tracks={tracks} />
            </View>
          )}

          {stats.months.length > 2 && (
            <View style={styles.section}>
              <T kind="heading">Hours per month</T>
              <ColumnChart
                key={period}
                hint="Slide along the bars."
                columns={stats.months.map((m, i) => ({
                  label: m.label,
                  axis: m.key.endsWith('-01') || (i === 0 && Number(m.key.slice(5)) < 9) ? m.key.slice(0, 4) : '',
                  value: m.hours,
                  display: `${number(Math.round(m.hours * 10) / 10)} hours`,
                }))}
              />
            </View>
          )}

          <View style={styles.section}>
            <T kind="heading">When you listen</T>
            <ListeningClock grid={stats.grid} />
          </View>

          {ages.rows.length > 0 && (
            <View style={styles.section}>
              <T kind="heading">What decades your music comes from</T>
              <ColumnChart
                key={`ages-${period}`}
                hint={`On average, your music came out in ${ages.averageYear}.`}
                columns={ages.rows.map((r) => ({
                  label: `released in the ${r.decade}s`,
                  axis: `${String(r.decade).slice(2)}s`,
                  value: r.plays,
                  display: `${number(r.plays)} plays`,
                }))}
              />
            </View>
          )}
        </>
      )}

      {today.length > 0 && (
        <View style={styles.section}>
          <T kind="heading">On this day</T>
          <OnThisDay days={today} now={now} tracks={tracks} />
        </View>
      )}

      {lost.length > 0 && (
        <View style={styles.section}>
          <T kind="heading">Favourites you left behind</T>
          <LostFavourites songs={lost.slice(0, 5)} tracks={tracks} />
          {lostTracks.length > 0 && (
            <Button
              label="Bring them back in a playlist"
              onPress={() => setDraft({ name: 'Lost favourites', description: "Songs I loved and haven't played in months. Made with Backspin.", tracks: lostTracks })}
            />
          )}
        </View>
      )}

      {marks.length > 0 && (
        <View style={styles.section}>
          <T kind="heading">Milestones</T>
          <Milestones marks={marks} next={next} tracks={tracks} />
        </View>
      )}

      {duos.length > 0 && (
        <View style={styles.section}>
          <T kind="heading">Best team-ups in your likes</T>
          <TeamUps duos={duos} />
        </View>
      )}
      <PlaylistSheet draft={draft} onClose={() => setDraft(null)} />
    </ScrollView>
  )
})

function RankRow({ item, index, share, value, cover, track }: { item: Ranked; index: number; share: number; value: string; cover: string | null | undefined; track?: Track }) {
  return (
    <View style={styles.rankLine}>
    <Pressable
      disabled={!track}
      onPress={() => {
        haptics.tap()
        if (track) void player.play([track])
      }}
      style={styles.rank}
      accessibilityLabel={`${index + 1}. ${item.name}, ${value}`}
    >
      <T kind="heading" style={{ width: 34, fontSize: index === 0 ? 28 : 19, lineHeight: 36, textAlign: 'center' }}>
        {index + 1}
      </T>
      {cover !== null && <Cover src={cover} size={index === 0 ? 64 : 46} />}
      <View style={{ flex: 1, gap: 3 }}>
        <T kind="strong" numberOfLines={1}>
          {item.name}
        </T>
        {item.detail !== '' && (
          <T kind="small" muted numberOfLines={1}>
            {item.detail}
          </T>
        )}
        <GrowBar share={share} delay={index * 45} />
      </View>
      <T style={{ fontVariant: ['tabular-nums'] }}>{value}</T>
    </Pressable>
    {track && <SpotifyLink path={`track/${track.id}`} name={track.name} />}
    </View>
  )
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: GUTTER, paddingBottom: 170, gap: 18 },
  hero: { borderRadius: 32, padding: 20, gap: 6, overflow: 'hidden' },
  rings: { position: 'absolute', width: 250, height: 250, right: -90, top: -96 },
  ring: { position: 'absolute', borderRadius: 999 },
  figure: { borderRadius: 18, paddingHorizontal: 13, paddingVertical: 8, minWidth: 84 },
  hours: { fontFamily: fonts.display, fontSize: 88, lineHeight: 112, letterSpacing: -2 },
  figures: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 10 },
  section: { gap: 12, paddingTop: 10 },
  note: { borderRadius: 26, padding: 18, gap: 4 },
  type: { borderRadius: 30, padding: 20, gap: 6 },
  rankLine: { flexDirection: 'row', alignItems: 'center' },
  rank: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 7 },
})
