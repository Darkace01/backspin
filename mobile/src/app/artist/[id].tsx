import { router, useLocalSearchParams } from 'expo-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import Animated, { useAnimatedReaction, useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { roleOf, shuffled } from '../../../../shared/tracks'
import type { ArtistCatalogue, Track } from '../../../../shared/types'
import { ArtistHeader, useArtistHeader } from '../../components/ArtistHeader'
import { Dock } from '../../components/Dock'
import { PlaylistSheet, type PlaylistDraft } from '../../components/PlaylistSheet'
import { ROW_HEIGHT, TrackRow } from '../../components/TrackRow'
import { Button, Chips, Empty, GUTTER, T } from '../../components/ui'
import { actions, player, useApp } from '../../lib/app'
import { haptics } from '../../lib/haptics'
import { useShade } from '../../lib/mode'
import { Paint, paintFor } from '../../lib/theme'

const PROGRESS_MS = 1500

type Role = 'any' | 'lead' | 'featured'
type Sort = 'newest' | 'oldest' | 'title'

export default function Artist() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const theme = useShade(paintFor(id))
  const insets = useSafeAreaInsets()
  const source = useApp((s) => s.source)
  const liked = useApp((s) => s.liked)
  const likedIds = useApp((s) => s.likedIds)
  const lookup = useApp((s) => s.tracks)
  const [catalogue, setCatalogue] = useState<ArtistCatalogue | null>(null)
  const [loading, setLoading] = useState(false)
  const [scope, setScope] = useState<'all' | 'liked'>('all')
  const [role, setRole] = useState<Role>('any')
  const [sort, setSort] = useState<Sort>('newest')
  const [photo, setPhoto] = useState<string | null>(null)
  const [draft, setDraft] = useState<PlaylistDraft | null>(null)

  const likedHere = useMemo(() => liked.map((l) => l.track).filter((t) => roleOf(t, id) !== 'none'), [id, liked])
  const name = useMemo(() => {
    for (const pool of [likedHere, catalogue?.tracks ?? [], [...lookup.values()]])
      for (const t of pool) for (const a of t.artists) if (a.id === id) return a.name
    return 'Artist'
  }, [catalogue, id, likedHere, lookup])

  const load = async (previous: ArtistCatalogue | undefined, active: () => boolean = () => true) => {
    if (!source) return
    setLoading(true)
    let shownAt = 0
    try {
      const result = await source.artistCatalogue(id, previous, (partial) => {
        if (!active() || Date.now() - shownAt < PROGRESS_MS) return
        shownAt = Date.now()
        setCatalogue(partial)
      })
      if (!active()) return
      setCatalogue(result)
      await actions.saveCatalogue(result)
    } catch (error) {
      if (active()) actions.fail(error)
    } finally {
      if (active()) setLoading(false)
    }
  }

  useEffect(() => {
    let mounted = true
    setPhoto(null)
    void source
      ?.artistImage?.(id)
      .then((url) => mounted && setPhoto(url))
      .catch(() => undefined)
    void (async () => {
      const cached = await actions.loadCatalogue(id)
      if (!mounted) return
      if (cached) setCatalogue(cached)
      else await load(undefined, () => mounted)
    })()
    return () => {
      mounted = false
    }
  }, [id, source])

  const base = useMemo(() => {
    if (scope === 'liked') return likedHere
    const all = catalogue?.tracks ?? []
    const seen = new Set(all.map((t) => t.id))
    return [...all, ...likedHere.filter((t) => !seen.has(t.id))]
  }, [catalogue, likedHere, scope])

  const list = useMemo(() => {
    const found = base.filter((t) => role === 'any' || roleOf(t, id) === role)
    if (sort === 'title') return found.sort((a, b) => a.name.localeCompare(b.name))
    return found.sort((a, b) => (sort === 'newest' ? -1 : 1) * a.releaseDate.localeCompare(b.releaseDate))
  }, [base, id, role, sort])

  const latest = useRef(list)
  latest.current = list
  const play = useCallback((track: Track) => void player.play(latest.current, latest.current.indexOf(track)), [])
  const header = useArtistHeader()
  const scroll = useSharedValue(0)
  const onScroll = useAnimatedScrollHandler((event) => {
    scroll.value = event.contentOffset.y
  })
  useAnimatedReaction(
    () => Math.floor(Math.max(0, scroll.value) / ROW_HEIGHT),
    (notch, before) => {
      if (before !== null && notch !== before) scheduleOnRN(haptics.scroll)
    },
  )
  const cover = (likedHere.find((t) => roleOf(t, id) === 'lead') ?? base[0])?.album.image?.replace('ab67616d00001e02', 'ab67616d0000b273')
  const lead = base.filter((t) => roleOf(t, id) === 'lead').length
  const accent = theme.ink
  const renderItem = useCallback(({ item }: { item: Track }) => <TrackRow track={item} accent={accent} onPlay={play} />, [accent, play])
  const more = catalogue !== null && (catalogue.ownNext !== null || catalogue.guestNext !== null)

  return (
    <Paint value={theme}>
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Animated.FlatList
        onScroll={onScroll}
        scrollEventThrottle={16}
        maxToRenderPerBatch={6}
        updateCellsBatchingPeriod={30}
        windowSize={9}
        removeClippedSubviews
        data={list}
        keyExtractor={(t) => t.id}
        contentContainerStyle={{ paddingTop: header.full, paddingBottom: insets.bottom + 100 }}
        initialNumToRender={9}
        ListHeaderComponent={
          <View style={styles.head}>
            <T kind="small" muted>
              You like {base.filter((t) => likedIds.has(t.id)).length} of {base.length.toLocaleString('en')} songs loaded.
            </T>
            <View style={styles.actions}>
              <Button primary icon="play" label="Play" disabled={!list.length} onPress={() => void player.play(list)} />
              <Button label="Shuffle" disabled={!list.length} onPress={() => void player.play(shuffled(list))} />
              <Button
                label="Playlist"
                icon="plus"
                disabled={!list.length}
                onPress={() =>
                  setDraft({
                    name: role === 'featured' ? `${name}: the guest spots` : name,
                    description: `Songs with ${name}. Made with Backspin.`,
                    tracks: list,
                  })
                }
              />
            </View>
            <Chips
              value={scope}
              onChange={setScope}
              options={[
                { value: 'all', label: 'All songs' },
                { value: 'liked', label: `Songs I like (${likedHere.length})` },
              ]}
            />
            <Chips
              value={role}
              onChange={setRole}
              options={[
                { value: 'any', label: `Everything (${base.length})` },
                { value: 'lead', label: `Their own (${lead})` },
                { value: 'featured', label: `Featured on (${base.length - lead})` },
              ]}
            />
            <Chips
              value={sort}
              onChange={setSort}
              options={[
                { value: 'newest', label: 'Newest' },
                { value: 'oldest', label: 'Oldest' },
                { value: 'title', label: 'A to Z' },
              ]}
            />
          </View>
        }
        renderItem={renderItem}
        ListFooterComponent={
          loading ? (
            <View style={{ padding: 24, gap: 10 }}>
              <ActivityIndicator color={accent} />
              <T kind="small" muted style={{ textAlign: 'center' }}>
                Going through their releases{catalogue ? `: ${catalogue.releasesLoaded} so far` : ''}…
              </T>
            </View>
          ) : list.length === 0 ? (
            <View style={{ padding: GUTTER }}>
              <Empty>No songs match that.</Empty>
            </View>
          ) : scope === 'all' && more ? (
            <Button
              style={{ margin: GUTTER }}
              label={`Load more (${catalogue.releasesLoaded} of ${catalogue.releasesTotal} releases checked)`}
              onPress={() => void load(catalogue)}
            />
          ) : undefined
        }
      />
      <ArtistHeader name={name} image={photo ?? cover} scroll={scroll} onBack={() => router.back()} />
      <Dock bottom={insets.bottom + 8} />
      <PlaylistSheet draft={draft} onClose={() => setDraft(null)} />
    </View>
    </Paint>
  )
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: GUTTER, gap: 12, paddingBottom: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
})
