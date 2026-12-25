import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, FlatList, StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, { FadeInDown, FadeInLeft, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { browse, GENRES, type Heard, type Length, type Lineup, type Scope, type Sort } from '../../../../shared/browse'
import {
  CURRENT_YEAR,
  matchMoment,
  periodName,
  releaseYear,
  seasonMonthsLabel,
  SEASONS,
  type SeasonChoice,
  YEARS,
} from '../../../../shared/seasons'
import { counted, playCounts, topSongs } from '../../../../shared/stats'
import { shuffled } from '../../../../shared/tracks'
import type { CataloguePage, Track } from '../../../../shared/types'
import { Crate } from '../../components/Crate'
import { EraArt } from '../../components/EraArt'
import { PlaylistSheet, type PlaylistDraft } from '../../components/PlaylistSheet'
import { SeasonButton } from '../../components/SeasonButton'
import { SeasonSky } from '../../components/SeasonSky'
import { SongSheet } from '../../components/SongSheet'
import { ROW_HEIGHT, TrackRow } from '../../components/TrackRow'
import { Button, Chips, Empty, Field, GUTTER, RoundButton, Switcher, T, ToggleChips } from '../../components/ui'
import { ITEM, YearWheel, type WheelHandle } from '../../components/YearWheel'
import { actions, player, useApp, usePlayer } from '../../lib/app'
import { setEra } from '../../lib/era'
import { haptics } from '../../lib/haptics'
import { useShade } from '../../lib/mode'
import { prefs } from '../../lib/prefs'
import { eraOf, Paint } from '../../lib/theme'
import { useScrollTicks } from '../../lib/useScrollTicks'
import { SpotifyCredit } from '../../components/Spotify'
import { useShake } from '../../lib/useShake'

const SEASON_CHOICES: SeasonChoice[] = ['all', ...SEASONS]
const CRATE = 60
type Layout = 'list' | 'swipe'
const NONE: Track[] = []
const BLANK: CataloguePage = { tracks: [], next: null, undated: 0 }

export default function Years() {
  const ticks = useScrollTicks()
  const insets = useSafeAreaInsets()
  const { width, height: windowHeight } = useWindowDimensions()
  const [height, setHeight] = useState(windowHeight - 76 - insets.bottom)
  const loaded = usePlayer((s) => s.queue.length > 0)
  const source = useApp((s) => s.source)
  const liked = useApp((s) => s.liked)
  const plays = useApp((s) => s.plays)
  const lookup = useApp((s) => s.tracks)
  const hemisphere = useApp((s) => s.hemisphere)
  const busy = useApp((s) => s.busy)
  const wheel = useRef<WheelHandle>(null)
  const [start] = useState(() => {
    const saved = Number(prefs.get('year'))
    return YEARS.includes(saved) ? saved : 1999
  })
  const [shown, setShown] = useState(start)
  const [year, setYear] = useState(start)
  const [season, setSeason] = useState<SeasonChoice>('all')
  const [scope, setScope] = useState<Scope>('all')
  const [open, setOpen] = useState(false)
  const [layout, setLayout] = useState<Layout>(() => (prefs.get('layout') === 'swipe' ? 'swipe' : 'list'))
  const [filtering, setFiltering] = useState(false)
  const [genre, setGenre] = useState('')
  const [typed, setTyped] = useState('')
  const [text, setText] = useState('')
  const [sort, setSort] = useState<Sort>('default')
  const [clean, setClean] = useState(false)
  const [familiar, setFamiliar] = useState(false)
  const [length, setLength] = useState<Length>('any')
  const [heard, setHeard] = useState<Heard>('any')
  const [lineup, setLineup] = useState<Lineup>('any')
  const [unliked, setUnliked] = useState(false)
  const [originals, setOriginals] = useState(false)
  const [catalogue, setCatalogue] = useState<CataloguePage>(BLANK)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const [panel, setPanel] = useState(120)
  const [draft, setDraft] = useState<PlaylistDraft | null>(null)
  const request = useRef(0)
  const era = eraOf(shown)
  const theme = useShade(era.theme)
  const accent = theme.ink
  const scroll = useSharedValue((start - YEARS[0]!) * ITEM)
  const idle = useSharedValue(1)
  const float = useAnimatedStyle(() => ({
    opacity: withTiming(idle.value < 1 ? 0 : 1, { duration: 180 }),
    transform: [{ translateY: withTiming(idle.value < 1 ? 380 : 0, { duration: 260 }) }],
  }))
  const topFloat = useAnimatedStyle(() => ({
    opacity: withTiming(idle.value < 1 ? 0 : 1, { duration: 180 }),
    transform: [{ translateY: withTiming(idle.value < 1 ? -120 : 0, { duration: 260 }) }],
  }))
  const close = useCallback(() => setOpen(false), [])
  const ground = useAnimatedStyle(() => ({ backgroundColor: withTiming(theme.bg, { duration: 320 }) }))

  useEffect(() => setEra(era), [era])
  const period = periodName(shown, season)

  useEffect(() => prefs.set('year', String(year)), [year])

  useEffect(() => {
    const timer = setTimeout(() => setText(typed), 400)
    return () => clearTimeout(timer)
  }, [typed])

  const load = async (offset: number) => {
    if (!source) return
    const id = ++request.current
    setLoading(true)
    setFailed(false)
    if (offset === 0) setCatalogue(BLANK)
    try {
      const page = await source.searchCatalogue({ year, season, hemisphere, genre, text }, offset)
      if (id !== request.current) return
      setCatalogue((current) => {
        const seen = new Set(current.tracks.map((t) => t.id))
        return {
          tracks: [...current.tracks, ...page.tracks.filter((t) => !seen.has(t.id))],
          next: page.next,
          undated: current.undated + page.undated,
        }
      })
    } catch (error) {
      if (id !== request.current) return
      setFailed(true)
      actions.fail(error)
    } finally {
      if (id === request.current) setLoading(false)
    }
  }

  useEffect(() => {
    if (scope === 'all') void load(0)
    else {
      request.current += 1
      setLoading(false)
    }
  }, [source, scope, year, season, hemisphere, genre, text])

  const totals = useMemo(() => {
    const map = new Map<number, number>()
    const add = (y: number) => map.set(y, (map.get(y) ?? 0) + 1)
    if (scope === 'plays') counted(plays).forEach((p) => add(new Date(p.at).getFullYear()))
    else liked.forEach((l) => add(releaseYear(l.track.releaseDate)))
    return map
  }, [liked, plays, scope])

  const then = useMemo(
    () => (scope === 'plays' ? topSongs(plays.filter((p) => matchMoment(p.at, year, season, hemisphere))).slice(0, 200) : []),
    [hemisphere, plays, scope, season, year],
  )

  useEffect(() => {
    if (then.length) void actions.hydrate(then.slice(0, 50).map((s) => s.trackId))
  }, [then])

  const counts = useMemo(() => playCounts(plays), [plays])
  const { list, playsThen, undated } = useMemo(
    () => browse({ scope, catalogue, liked, then, lookup, year, season, hemisphere, text: typed, clean, familiar: familiar && scope === 'all', sort, length, heard, lineup, unliked: unliked && scope !== 'likes', originals, counts }),
    [catalogue, clean, counts, familiar, heard, length, lineup, originals, unliked, hemisphere, liked, lookup, scope, season, sort, then, typed, year],
  )

  const surprise = () => {
    const pool = scope === 'all' ? YEARS.filter((y) => y >= 1960) : [...totals.keys()].filter((y) => YEARS.includes(y))
    const pick = pool[Math.floor(Math.random() * pool.length)]
    haptics.thump()
    if (pick) wheel.current?.goTo(pick)
    if (scope !== 'plays') setSeason(SEASON_CHOICES[Math.floor(Math.random() * SEASON_CHOICES.length)]!)
  }
  useShake(() => {
    const { shuffle, queue } = player.getState()
    if (!shuffle || queue.length < 2) surprise()
  })

  const active = [
    genre !== '' && scope === 'all',
    typed !== '',
    clean,
    familiar && scope === 'all',
    sort !== 'default',
    length !== 'any',
    heard !== 'any',
    lineup !== 'any',
    unliked && scope !== 'likes',
    originals,
  ].filter(Boolean).length
  const clear = () => {
    haptics.thump()
    setGenre('')
    setTyped('')
    setClean(false)
    setFamiliar(false)
    setSort('default')
    setLength('any')
    setHeard('any')
    setLineup('any')
    setUnliked(false)
    setOriginals(false)
  }
  const emptyText = {
    all: active > 0 ? `No songs from ${period} match these filters${catalogue.next !== null ? ' yet. Load more, or clear a filter' : ''}.` : `No songs found for ${period}.`,
    likes: active > 0 ? `None of your liked songs from ${period} match these filters.` : `You haven't liked any songs from ${period} yet.`,
    plays: active > 0 ? `Nothing you played in ${period} matches these filters.` : `No plays recorded in ${period}. Import your Spotify history in Settings to fill in the past.`,
  }[scope]

  const loadMore = () => {
    if (scope === 'all' && active === 0 && !loading && !failed && catalogue.next !== null) void load(catalogue.next)
  }
  const art = Math.min(360, width * 0.9)
  const lift = loaded ? 82 : 14
  const focus = Math.min(height / 2, Math.max(insets.top + 88, height - lift - panel - ITEM * 0.8))
  const playlist = () =>
    setDraft({
      name: scope === 'plays' ? `My ${period}` : period,
      description: scope === 'plays' ? `What I was playing in ${period}. Made with Backspin.` : `Songs from ${period}. Made with Backspin.`,
      tracks: list,
    })

  const header = (
    <View>
      <View style={styles.controls}>
        <View style={styles.actions}>
          <RoundButton filled name="play" label={`Play ${period}`} size={60} disabled={!list.length} onPress={() => void player.play(list)} />
          <RoundButton name="shuffle" label="Shuffle" disabled={!list.length} onPress={() => void player.play(shuffled(list))} />
          <RoundButton name="plus" label="Make a playlist" disabled={!list.length} onPress={playlist} />
          <View style={{ flex: 1 }} />
          <RoundButton name="sliders" label={active ? `Filters, ${active} on` : 'Filters'} on={filtering || active > 0} onPress={() => setFiltering(!filtering)} />
        </View>
        {filtering && (
          <Animated.View entering={FadeInDown.duration(220)} style={{ gap: 10 }}>
            <Field placeholder="Song, artist or album" value={typed} onChangeText={setTyped} accessibilityLabel="Filter songs" returnKeyType="search" />
            <Chips
              value={scope}
              onChange={(next) => {
                setScope(next)
                if (next === 'plays' && !plays.some((p) => new Date(p.at).getFullYear() === year)) wheel.current?.goTo(CURRENT_YEAR)
              }}
              options={[
                { value: 'all', label: 'All music' },
                { value: 'likes', label: totals.get(shown) && scope !== 'plays' ? `Songs I like (${totals.get(shown)})` : 'Songs I like' },
                { value: 'plays', label: 'What I played then' },
              ]}
            />
            {scope === 'all' && (
              <Chips value={genre} accent={accent} onChange={setGenre} options={[{ value: '', label: 'Any genre' }, ...GENRES.map((g) => ({ value: g, label: g }))]} />
            )}
            <Chips
              value={sort}
              accent={accent}
              onChange={setSort}
              options={[
                { value: 'default', label: { all: 'Best match', likes: 'Recently liked', plays: 'Most played' }[scope] },
                { value: 'released', label: 'Release date' },
                { value: 'title', label: 'Title' },
                { value: 'artist', label: 'Artist' },
                { value: 'played', label: 'Most played by me' },
                { value: 'shortest', label: 'Shortest' },
                { value: 'longest', label: 'Longest' },
              ]}
            />
            <ToggleChips
              options={[
                { label: 'Under 3 min', on: length === 'short', onPress: () => setLength(length === 'short' ? 'any' : 'short') },
                { label: '3 to 5 min', on: length === 'medium', onPress: () => setLength(length === 'medium' ? 'any' : 'medium') },
                { label: 'Over 5 min', on: length === 'long', onPress: () => setLength(length === 'long' ? 'any' : 'long') },
                { label: 'New to me', on: heard === 'new', onPress: () => setHeard(heard === 'new' ? 'any' : 'new') },
                { label: "I've played it", on: heard === 'played', onPress: () => setHeard(heard === 'played' ? 'any' : 'played') },
                { label: 'One artist', on: lineup === 'solo', onPress: () => setLineup(lineup === 'solo' ? 'any' : 'solo') },
                { label: 'With guests', on: lineup === 'guests', onPress: () => setLineup(lineup === 'guests' ? 'any' : 'guests') },
                { label: 'No live or remixes', on: originals, onPress: () => setOriginals(!originals) },
                { label: 'Hide explicit', on: clean, onPress: () => setClean(!clean) },
                ...(scope === 'likes' ? [] : [{ label: 'Not liked yet', on: unliked, onPress: () => setUnliked(!unliked) }]),
                ...(scope === 'all' ? [{ label: 'Artists I like', on: familiar, onPress: () => setFamiliar(!familiar) }] : []),
              ]}
            />
          </Animated.View>
        )}
        <View style={styles.actions}>
          <T kind="strong" style={{ flex: 1 }}>{`${list.length}${scope === 'all' && catalogue.next !== null ? '+' : ''} ${list.length === 1 ? 'song' : 'songs'}`}</T>
          {active > 0 && <Button label="Clear filters" onPress={clear} />}
          <Switcher
            value={layout}
            onChange={(value) => {
              setLayout(value)
              prefs.set('layout', value)
            }}
            options={[
              { value: 'list', label: 'List' },
              { value: 'swipe', label: 'Swipe' },
            ]}
          />
        </View>
        {(undated > 0 || busy) && (
          <T kind="small" muted>
            {undated > 0 ? `${undated} more came out in ${year}, but Spotify doesn't say which month. ` : ''}
            {busy ? `${busy}…` : ''}
          </T>
        )}
        {layout === 'list' && <SpotifyCredit />}
      </View>
      {layout === 'swipe' && list.length > 0 && <Crate key={`${year}-${season}-${scope}-${sort}`} tracks={list} count={CRATE} onNearEnd={loadMore} />}
    </View>
  )

  return (
    <Paint value={theme}>
      <Animated.View style={[styles.screen, ground]} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
        <SeasonSky season={season} />
        <View style={[styles.art, { top: focus - art / 2, right: -art * 0.42 }]}>
          <EraArt key={era.decade} era={era} size={art} scroll={scroll} step={ITEM} />
        </View>
        <YearWheel ref={wheel} initial={start} scroll={scroll} idle={idle} height={height} focus={focus} year={shown} onSpin={setShown} onSettle={setYear} />
        <Animated.View pointerEvents="box-none" style={[styles.top, { top: insets.top + 6 }, topFloat]}>
          <Animated.View key={era.decade} entering={FadeInLeft.duration(260)} style={[styles.title, { backgroundColor: theme.surface }]}>
            <T kind="heading" numberOfLines={1} accessibilityRole="header">
              {era.title}
            </T>
          </Animated.View>
          <RoundButton name="dice" label="Surprise me" size={48} onPress={surprise} />
        </Animated.View>
        <Animated.View onLayout={(e) => setPanel(e.nativeEvent.layout.height)} style={[styles.panel, { bottom: lift, backgroundColor: theme.dark ? theme.card : theme.surface }, float]}>
          <View style={styles.seasons}>
            {SEASONS.map((s) => (
              <SeasonButton key={s} season={s} on={season === s} onPress={() => setSeason(season === s ? 'all' : s)} />
            ))}
            <RoundButton
              name="sliders"
              size={44}
              label={active ? `Filters, ${active} on` : 'Filters'}
              on={active > 0}
              onPress={() => {
                setFiltering(true)
                setOpen(true)
              }}
            />
          </View>
          <View style={styles.actions}>
            <RoundButton filled name="play" label={`Play ${period}`} size={48} disabled={!list.length} onPress={() => void player.play(list)} />
            <Button icon="up" label={loading && !list.length ? 'Finding songs…' : `${{ all: 'Songs from', likes: 'My likes from', plays: 'What I played in' }[scope]} ${period}`} style={[styles.songs, { backgroundColor: theme.raised }]} onPress={() => setOpen(true)} />
          </View>
        </Animated.View>
        {open && (
          <SongSheet title={period} detail={`${scope === 'plays' ? 'Played' : 'Released'} ${seasonMonthsLabel(season, hemisphere)} ${shown}`} top={insets.top} onClose={close}>
      <FlatList {...ticks}
        data={layout === 'list' ? list : NONE}
        onEndReached={layout === 'list' ? loadMore : undefined}
        onEndReachedThreshold={0.6}
        maxToRenderPerBatch={6}
        keyExtractor={(track: Track) => track.id}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingBottom: 170 }}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={8}
        windowSize={7}
        renderItem={({ item, index }) => (
          <Animated.View entering={index < 10 ? FadeInDown.delay(index * 35).duration(260) : undefined} style={{ height: ROW_HEIGHT }}>
            <TrackRow
              track={item}
              tracks={list}
              index={index}
              accent={accent}
              note={scope === 'plays' ? `${playsThen.get(item.id) ?? 0} then` : undefined}
            />
          </Animated.View>
        )}
        ListFooterComponent={
          loading ? (
            <ActivityIndicator color={accent} style={{ padding: 30 }} />
          ) : failed && scope === 'all' ? (
            <View style={{ padding: GUTTER, gap: 14 }}>
              <Empty>{`Couldn't load songs from ${period}.`}</Empty>
              <Button label="Try again" onPress={() => void load(catalogue.next ?? 0)} />
            </View>
          ) : list.length === 0 ? (
            <View style={{ padding: GUTTER, gap: 14 }}>
              <Empty>{emptyText}</Empty>
              {scope === 'all' && catalogue.next !== null && <Button label={`More from ${period}`} onPress={() => void load(catalogue.next!)} />}
            </View>
          ) : scope === 'all' && catalogue.next !== null && layout === 'list' ? (
            <Button label={`More from ${period}`} style={{ margin: GUTTER }} onPress={() => void load(catalogue.next!)} />
          ) : undefined
        }
      />
          </SongSheet>
        )}
        <PlaylistSheet draft={draft} onClose={() => setDraft(null)} />
      </Animated.View>
    </Paint>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden' },
  art: { position: 'absolute', pointerEvents: 'none' },
  top: { position: 'absolute', left: GUTTER, right: GUTTER, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { height: 48, borderRadius: 24, paddingHorizontal: 18, justifyContent: 'center' },
  panel: { position: 'absolute', left: 10, right: 10, borderRadius: 32, padding: 10, gap: 8, overflow: 'hidden', boxShadow: '0px 10px 28px rgba(20,4,8,0.28)' },
  controls: { paddingHorizontal: GUTTER, paddingTop: 4, paddingBottom: 18, gap: 16 },
  seasons: { flexDirection: 'row', gap: 6 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  songs: { flex: 1, minHeight: 48, borderRadius: 24 },
})
