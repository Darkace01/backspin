import { useCallback, useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { YEARS } from '../../../shared/seasons'
import { haptics } from '../lib/haptics'
import { eraOf, useTheme } from '../lib/theme'
import { GUTTER } from './ui'

export const ITEM = 60
const PUSH = 26
const SETTLE_MS = 320
const REST_MS = 280

export interface WheelHandle {
  goTo(year: number): void
}

function Year({
  year,
  index,
  span,
  scroll,
  onPress,
}: {
  year: number
  index: number
  span: number
  scroll: SharedValue<number>
  onPress: () => void
}) {
  const theme = useTheme()
  const { font, ems } = eraOf(year)
  const size = Math.min(128, span / ems)
  const row = useAnimatedStyle(() => {
    const offset = index - scroll.value / ITEM
    return {
      opacity: interpolate(Math.abs(offset), [0, 1, 6], [1, 0.62, 0.14], Extrapolation.CLAMP),
      transform: [{ translateY: interpolate(offset, [-1, 0, 1], [-PUSH, 0, PUSH], Extrapolation.CLAMP) }],
    }
  })
  const label = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(Math.abs(index - scroll.value / ITEM), [0, 1, 6], [1, 0.44, 0.3], Extrapolation.CLAMP) }],
  }))
  return (
    <Pressable onPress={onPress} accessible={false} style={styles.item}>
      <Animated.View style={[styles.row, row]}>
        <Animated.Text
          allowFontScaling={false}
          numberOfLines={1}
          style={[styles.label, { fontFamily: font, fontSize: size, lineHeight: size * 1.4, marginVertical: -size, color: theme.ink }, label]}
        >
          {year}
        </Animated.Text>
      </Animated.View>
    </Pressable>
  )
}

export function YearWheel({
  ref,
  initial,
  scroll,
  idle,
  height,
  focus,
  year,
  onSpin,
  onSettle,
}: {
  ref: Ref<WheelHandle>
  initial: number
  scroll: SharedValue<number>
  idle: SharedValue<number>
  height: number
  focus: number
  year: number
  onSpin: (year: number) => void
  onSettle: (year: number) => void
}) {
  const { width } = useWindowDimensions()
  const still = useReducedMotion()
  const list = useRef<Animated.ScrollView>(null)
  const placed = useRef(false)
  const start = initial - YEARS[0]!
  const settle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(settle.current), [])

  const goTo = useCallback(
    (target: number) => {
      const index = Math.min(YEARS.length - 1, Math.max(0, target - YEARS[0]!))
      list.current?.scrollTo({ y: index * ITEM, animated: !still })
    },
    [still],
  )
  useImperativeHandle(ref, () => ({ goTo }), [goTo])

  const passed = (index: number) => {
    const next = YEARS[index]!
    haptics.tick()
    onSpin(next)
    clearTimeout(settle.current)
    settle.current = setTimeout(() => onSettle(next), SETTLE_MS)
  }

  const onScroll = useAnimatedScrollHandler((event) => {
    scroll.value = event.contentOffset.y
    idle.value = 0
    idle.value = withDelay(REST_MS, withTiming(1, { duration: 1 }))
  })
  useAnimatedReaction(
    () => Math.min(YEARS.length - 1, Math.max(0, Math.round(scroll.value / ITEM))),
    (index, previous) => {
      if (previous !== null && index !== previous) scheduleOnRN(passed, index)
    },
  )

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Year"
      accessibilityValue={{ text: String(year) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => goTo(year + (event.nativeEvent.actionName === 'increment' ? 1 : -1))}
    >
      <Animated.ScrollView
        ref={list}
        showsVerticalScrollIndicator={false}
        style={{ height }}
        snapToInterval={ITEM}
        decelerationRate="normal"
        scrollEventThrottle={16}
        onScroll={onScroll}
        contentOffset={{ x: 0, y: start * ITEM }}
        onContentSizeChange={() => {
          if (placed.current) return
          placed.current = true
          list.current?.scrollTo({ y: start * ITEM, animated: false })
        }}
        contentContainerStyle={{ paddingTop: focus - ITEM / 2, paddingBottom: height - focus - ITEM / 2 }}
      >
        {YEARS.map((item, index) => (
          <Year
            key={item}
            year={item}
            index={index}
            span={width * 0.6}
            scroll={scroll}
            onPress={() => goTo(item)}
          />
        ))}
      </Animated.ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  item: { height: ITEM, justifyContent: 'center', paddingHorizontal: GUTTER },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { includeFontPadding: false, transformOrigin: 'left center' },
})
