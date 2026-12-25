import { router } from 'expo-router'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, {
  Easing,
  interpolate,
  interpolateColor,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { IconName } from '../../../shared/icons'
import { SEASONS } from '../../../shared/seasons'
import { EraArt } from '../components/EraArt'
import { TapeArt } from '../components/TapeArt'
import { Button, GUTTER, Icon, T } from '../components/ui'
import { haptics } from '../lib/haptics'
import { useDark } from '../lib/mode'
import { prefs } from '../lib/prefs'
import { dim, ERAS, eraOf, fonts, Paint, paints, useTheme, type Theme } from '../lib/theme'

const ART = 270
const BARS = [0.35, 0.6, 0.48, 0.8, 0.62, 1, 0.74]

interface Page {
  theme: Theme
  title: string
  body: string
  art: (beat: SharedValue<number>) => ReactNode
}

function YearsArt({ beat }: { beat: SharedValue<number> }) {
  const theme = useTheme()
  return (
    <>
      <EraArt era={eraOf(1977)} size={ART} scroll={beat} step={0.25} />
      <View style={[styles.year, { backgroundColor: theme.surface }]}>
        <T style={{ fontFamily: fonts.display, fontSize: 38, lineHeight: 50 }}>1977</T>
      </View>
    </>
  )
}

function Badge({ icon, size = 92 }: { icon: IconName; size?: number }) {
  const theme = useTheme()
  return (
    <View style={[styles.badge, { width: size, height: size, borderRadius: size * 0.34, backgroundColor: theme.surface }]}>
      <Icon name={icon} size={size * 0.46} color={theme.ink} />
    </View>
  )
}

function SwipeArt({ beat }: { beat: SharedValue<number> }) {
  const theme = useTheme()
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(beat.value, [0, 0.25, 0.5, 0.75, 1], [0, 62, 0, -62, 0]) }] }))
  return (
    <View style={[styles.swipe, { backgroundColor: theme.ink }]}>
      <Icon name="heart" size={26} color={theme.bg} />
      <Icon name="plus" size={26} color={theme.bg} />
      <Animated.View style={[styles.row, { backgroundColor: theme.surface }, slide]}>
        <View style={[styles.sleeve, { backgroundColor: theme.pop }]} />
        <View style={{ flex: 1, gap: 9 }}>
          <View style={[styles.line, { width: '78%', backgroundColor: theme.ink }]} />
          <View style={[styles.line, { width: '50%', backgroundColor: theme.muted }]} />
        </View>
      </Animated.View>
    </View>
  )
}

function ShakeArt({ beat }: { beat: SharedValue<number> }) {
  const theme = useTheme()
  const shake = useAnimatedStyle(() => ({
    transform: [{ rotate: `${beat.value < 0.4 ? Math.sin(beat.value * 60) * 11 : 0}deg` }],
  }))
  return (
    <Animated.View style={[styles.phone, { backgroundColor: theme.ink }, shake]}>
      <View style={[styles.screen, { backgroundColor: theme.surface }]}>
        <Icon name="shuffle" size={62} color={theme.ink} />
      </View>
    </Animated.View>
  )
}

function Bar({ share, index, beat }: { share: number; index: number; beat: SharedValue<number> }) {
  const theme = useTheme()
  const grow = useAnimatedStyle(() => ({ height: 200 * share * (0.82 + 0.18 * Math.sin(beat.value * Math.PI * 2 + index)) }))
  return <Animated.View style={[styles.bar, { backgroundColor: index === 5 ? theme.pop : theme.ink }, grow]} />
}

const PAGES: Page[] = [
  {
    theme: ERAS[2]!.theme,
    title: 'Scroll through time',
    body: 'Spin the wheel to any year since 1950. The controls slide away while you scroll and come back when you stop. Tap the dice for a surprise.',
    art: (beat) => <YearsArt beat={beat} />,
  },
  {
    theme: ERAS[3]!.theme,
    title: 'Pick a season, then filter',
    body: 'Choose summer 1984 or winter 2009. Then narrow it by genre, length, guests, or songs that are new to you.',
    art: () => (
      <View style={styles.seasons}>
        {SEASONS.map((season) => (
          <Badge key={season} icon={season} size={112} />
        ))}
      </View>
    ),
  },
  {
    theme: paints.artists,
    title: 'Swipe any song',
    body: 'Swipe right to like it, left to add it to your mixtape. Press and hold to open the artist, with every song they lead or guest on.',
    art: (beat) => <SwipeArt beat={beat} />,
  },
  {
    theme: ERAS[4]!.theme,
    title: 'Shuffle with a shake',
    body: 'Turn on shuffle in the player, then shake your phone to jump to another song. You can also swipe the cover to change song.',
    art: (beat) => <ShakeArt beat={beat} />,
  },
  {
    theme: paints.stats,
    title: 'See what you really play',
    body: 'Top artists, habits, streaks, milestones and forgotten favourites. Import your Spotify history in Settings to go back years.',
    art: (beat) => (
      <View style={styles.bars}>
        {BARS.map((share, i) => (
          <Bar key={i} share={share} index={i} beat={beat} />
        ))}
      </View>
    ),
  },
  {
    theme: paints.mixtape,
    title: 'Make a mixtape',
    body: 'Collect songs on a temporary tape, or save them as a real playlist. Music plays through your Spotify app, so keep it installed.',
    art: () => <TapeArt width={ART} title="My first tape" sideA={5} sideB={3} spinning />,
  },
]

function Dot({ index, at, width, color }: { index: number; at: SharedValue<number>; width: number; color: string }) {
  const style = useAnimatedStyle(() => {
    const near = Math.max(0, 1 - Math.abs(at.value / width - index))
    return { width: 9 + near * 19, opacity: 0.35 + near * 0.65 }
  })
  return <Animated.View style={[{ height: 9, borderRadius: 5, backgroundColor: color }, style]} />
}

export default function Tour() {
  const insets = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const dark = useDark()
  const still = useReducedMotion()
  const list = useRef<Animated.ScrollView>(null)
  const [page, setPage] = useState(0)
  const [stage, setStage] = useState(height * 0.7)
  const at = useSharedValue(0)
  const beat = useSharedValue(0)
  const themes = PAGES.map((p) => (dark ? dim(p.theme) : p.theme))
  const grounds = themes.map((t) => t.bg)
  const theme = themes[page]!
  const last = page === PAGES.length - 1
  const scale = Math.min(1, (height - insets.top - insets.bottom - 400) / ART)

  useEffect(() => {
    prefs.set('toured', 'yes')
    if (!still) beat.value = withRepeat(withTiming(1, { duration: 3200, easing: Easing.linear }), -1)
  }, [beat, still])

  const onScroll = useAnimatedScrollHandler((event) => {
    at.value = event.contentOffset.x
  })
  const ground = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      at.value / width,
      grounds.map((_, i) => i),
      grounds,
    ),
  }))
  const close = () => {
    haptics.success()
    if (router.canGoBack()) router.back()
    else router.replace('/')
  }

  return (
    <Paint value={theme}>
      <Animated.View style={[{ flex: 1 }, ground]}>
        <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
          <Button label={last ? 'Close' : 'Skip'} onPress={close} />
        </View>
        <Animated.ScrollView
          ref={list}
          style={{ flex: 1 }}
          horizontal
          pagingEnabled
          onLayout={(e) => setStage(e.nativeEvent.layout.height)}
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={onScroll}
          onScrollEndDrag={haptics.tick}
          onMomentumScrollEnd={(e) => setPage(Math.min(PAGES.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / width))))}
        >
          {PAGES.map((item, i) => (
            <Paint key={item.title} value={themes[i]!}>
              <View style={[styles.page, { width, height: stage }]} accessibilityElementsHidden={i !== page} importantForAccessibility={i === page ? 'auto' : 'no-hide-descendants'}>
                <View style={[styles.stage, { height: ART * scale }]}>
                  <View style={[styles.art, { transform: [{ scale }] }]}>{item.art(beat)}</View>
                </View>
                <View style={{ gap: 12, minHeight: 210 }}>
                  <T kind="title" accessibilityRole="header">
                    {item.title}
                  </T>
                  <T style={{ fontSize: 17, lineHeight: 25 }}>{item.body}</T>
                </View>
              </View>
            </Paint>
          ))}
        </Animated.ScrollView>
        <View style={[styles.foot, { paddingBottom: insets.bottom + 20 }]}>
          <View style={styles.dots} accessible accessibilityLabel={`Page ${page + 1} of ${PAGES.length}`}>
            {PAGES.map((item, i) => (
              <Dot key={item.title} index={i} at={at} width={width} color={theme.ink} />
            ))}
          </View>
          <Button
            primary
            label={last ? 'Start listening' : 'Next'}
            style={styles.next}
            onPress={() => {
              if (last) return close()
              list.current?.scrollTo({ x: (page + 1) * width, animated: !still })
              setPage(page + 1)
            }}
          />
        </View>
      </Animated.View>
    </Paint>
  )
}

const styles = StyleSheet.create({
  top: { alignItems: 'flex-end', paddingHorizontal: GUTTER },
  page: { paddingHorizontal: GUTTER, justifyContent: 'space-evenly' },
  stage: { alignItems: 'center', justifyContent: 'center' },
  art: { width: ART, height: ART, alignItems: 'center', justifyContent: 'center' },
  year: { position: 'absolute', left: -14, bottom: 8, borderRadius: 24, paddingHorizontal: 18 },
  badge: { alignItems: 'center', justifyContent: 'center' },
  seasons: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, width: 238 },
  swipe: { width: ART, height: 104, borderRadius: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, overflow: 'hidden' },
  row: { position: 'absolute', left: 0, right: 0, height: 104, borderRadius: 28, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 },
  sleeve: { width: 70, height: 70, borderRadius: 14 },
  line: { height: 11, borderRadius: 6 },
  phone: { width: 138, height: 250, borderRadius: 30, padding: 9 },
  screen: { flex: 1, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  bars: { height: 210, flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  bar: { width: 27, borderTopLeftRadius: 9, borderTopRightRadius: 9 },
  foot: { paddingHorizontal: GUTTER, gap: 18 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 7 },
  next: { minHeight: 60, borderRadius: 30 },
})
