import { router } from 'expo-router'
import { memo, useCallback, useMemo, useState } from 'react'
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { likedArtists, normalise } from '../../../../shared/tracks'
import { Cover } from '../../components/Cover'
import { Chips, Empty, Field, GUTTER, painted, T } from '../../components/ui'
import { useApp } from '../../lib/app'
import { haptics } from '../../lib/haptics'
import { Paint, paintFor, paints } from '../../lib/theme'
import { useScrollTicks } from '../../lib/useScrollTicks'

type LikedArtist = ReturnType<typeof likedArtists>[number]
type Role = 'any' | 'lead' | 'featured'
const CAPTION = 62
type Sort = 'songs' | 'recent' | 'name'

const ArtistTile = memo(function ArtistTile({ artist, size }: { artist: LikedArtist; size: number }) {
  const theme = paintFor(artist.id)
  return (
    <Paint value={theme}>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          haptics.tap()
          router.push(`/artist/${artist.id}`)
        }}
        style={({ pressed }) => [styles.tile, { width: size, height: size + CAPTION, backgroundColor: theme.bg, opacity: pressed ? 0.75 : 1 }]}
      >
        <Cover src={artist.image} size={size} radius={0} />
        <View style={styles.caption}>
          <T kind="heading" numberOfLines={1} style={{ fontSize: 17, lineHeight: 22 }}>
            {artist.name}
          </T>
          <T kind="small" numberOfLines={1}>
            {[artist.lead && `${artist.lead} liked`, artist.featured && `${artist.featured} as a guest`].filter(Boolean).join(', ')}
          </T>
        </View>
      </Pressable>
    </Paint>
  )
})

export default painted(paints.artists, function Artists() {
  const ticks = useScrollTicks()
  const { width } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const liked = useApp((s) => s.liked)
  const busy = useApp((s) => s.busy)
  const [text, setText] = useState('')
  const [role, setRole] = useState<Role>('any')
  const [sort, setSort] = useState<Sort>('songs')
  const artists = useMemo(() => likedArtists(liked), [liked])
  const list = useMemo(() => {
    const needle = normalise(text)
    const found = artists.filter(
      (a) => normalise(a.name).includes(needle) && (role === 'any' || (role === 'lead' ? a.lead > 0 : a.featured > 0 && a.lead === 0)),
    )
    if (sort === 'name') found.sort((a, b) => a.name.localeCompare(b.name))
    if (sort === 'recent') found.sort((a, b) => b.latest - a.latest)
    return found
  }, [artists, role, sort, text])

  const size = (width - GUTTER * 2 - 12) / 2
  const renderItem = useCallback(({ item }: { item: LikedArtist }) => <ArtistTile artist={item} size={size} />, [size])

  return (
    <FlatList {...ticks}
      initialNumToRender={6}
      maxToRenderPerBatch={4}
      updateCellsBatchingPeriod={30}
      windowSize={7}
      removeClippedSubviews
      data={list}
      keyExtractor={(a) => a.id}
      contentContainerStyle={{ paddingTop: insets.top + 18, paddingBottom: 170 }}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View style={styles.head}>
          <T kind="title" accessibilityRole="header">
            Your artists
          </T>
          <T muted>
            {artists.length.toLocaleString('en')} artists across {liked.length.toLocaleString('en')} songs you like.
          </T>
          <Field placeholder="Find an artist" value={text} onChangeText={setText} accessibilityLabel="Find an artist" />
          <Chips
            value={role}
            onChange={setRole}
            options={[
              { value: 'any', label: 'Everyone' },
              { value: 'lead', label: 'Main artists' },
              { value: 'featured', label: 'Only as a guest' },
            ]}
          />
          <Chips
            value={sort}
            onChange={setSort}
            options={[
              { value: 'songs', label: 'Most liked' },
              { value: 'recent', label: 'Recently liked' },
              { value: 'name', label: 'A to Z' },
            ]}
          />
        </View>
      }
      numColumns={2}
      columnWrapperStyle={styles.pair}
      renderItem={renderItem}
      ListEmptyComponent={
        <View style={{ padding: GUTTER }}>
          <Empty>
            {liked.length > 0 ? 'No artists match that.' : busy ? `${busy}…` : 'Like some songs and their artists will show up here.'}
          </Empty>
        </View>
      }
    />
  )
})

const styles = StyleSheet.create({
  head: { paddingHorizontal: GUTTER, gap: 12, paddingBottom: 12 },
  pair: { paddingHorizontal: GUTTER, gap: 12, marginBottom: 12 },
  tile: { borderRadius: 26, overflow: 'hidden' },
  caption: { paddingHorizontal: 14, height: CAPTION, justifyContent: 'center' },
})
