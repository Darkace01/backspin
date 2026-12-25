import { useEffect, useState } from 'react'
import { StyleSheet, View, type GestureResponderEvent } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated'
import { haptics } from '../lib/haptics'
import { alpha, useTheme } from '../lib/theme'
import { T } from './ui'

const PLOT = 150
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const hourLabel = (h: number) => `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`

export function useCountUp(target: number): number {
  const [value, setValue] = useState(0)
  useEffect(() => {
    const started = Date.now()
    let frame = 0
    const step = () => {
      const t = Math.min(1, (Date.now() - started) / 900)
      setValue(Math.round(target * (1 - (1 - t) ** 4)))
      if (t < 1) frame = requestAnimationFrame(step)
    }
    step()
    return () => cancelAnimationFrame(frame)
  }, [target])
  return value
}

function useGrow(delay: number) {
  const grow = useSharedValue(0)
  useEffect(() => {
    grow.set(withDelay(delay, withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) })))
  }, [delay, grow])
  return grow
}

function Column({ share, delay, dim }: { share: number; delay: number; dim: boolean }) {
  const theme = useTheme()
  const grow = useGrow(delay)
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: grow.value }] }))
  return (
    <View style={styles.columnSlot}>
      <Animated.View
        style={[styles.column, { height: Math.max(share > 0 ? 2 : 0, share * PLOT), backgroundColor: theme.ink, opacity: dim ? 0.4 : 1 }, style]}
      />
    </View>
  )
}

export interface ColumnData {
  label: string
  axis: string
  value: number
  display: string
}

export function ColumnChart({ columns, hint }: { columns: ColumnData[]; hint: string }) {
  const theme = useTheme()
  const [active, setActive] = useState<number | null>(null)
  const [width, setWidth] = useState(1)
  const max = Math.max(1, ...columns.map((c) => c.value))
  const scrub = (event: GestureResponderEvent) => {
    const index = Math.min(columns.length - 1, Math.max(0, Math.floor((event.nativeEvent.locationX / width) * columns.length)))
    if (index !== active) {
      haptics.tick()
      setActive(index)
    }
  }
  const shown = active === null ? null : columns[active]
  return (
    <View
      style={[styles.card, { backgroundColor: theme.surface }]}
      accessible
      accessibilityLabel={columns.map((c) => `${c.label}: ${c.display}`).join('. ')}
    >
      <T kind="small" muted={!shown}>
        {shown ? `${shown.display}, ${shown.label}` : hint}
      </T>
      <View
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={scrub}
        onResponderMove={scrub}
      >
        <View style={[styles.plot, { borderColor: theme.line, pointerEvents: 'none' }]}>
          {columns.map((c, i) => (
            <Column key={c.label} share={c.value / max} delay={Math.min(600, i * 18)} dim={active !== null && active !== i} />
          ))}
        </View>
      </View>
      <View style={styles.axis}>
        {columns.map((c) => (
          <View key={c.label} style={{ flex: 1, alignItems: 'center' }}>
            {c.axis !== '' && (
              <T kind="small" muted numberOfLines={1} style={styles.axisLabel}>
                {c.axis}
              </T>
            )}
          </View>
        ))}
      </View>
    </View>
  )
}

export function ListeningClock({ grid }: { grid: number[][] }) {
  const theme = useTheme()
  const [active, setActive] = useState<[number, number] | null>(null)
  const [size, setSize] = useState({ width: 1, height: 1 })
  const max = Math.max(1, ...grid.flat())
  const scrub = (event: GestureResponderEvent) => {
    const { locationX, locationY } = event.nativeEvent
    const day = Math.min(6, Math.max(0, Math.floor((locationY / size.height) * 7)))
    const hour = Math.min(23, Math.max(0, Math.floor((locationX / size.width) * 24)))
    if (!active || active[0] !== day || active[1] !== hour) {
      haptics.tick()
      setActive([day, hour])
    }
  }
  return (
    <View style={[styles.card, { backgroundColor: theme.surface }]} accessible accessibilityLabel="Plays by day and hour">
      <T kind="small" muted={!active}>
        {active
          ? `${DAYS[active[0]]} ${hourLabel(active[1])}: ${grid[active[0]]![active[1]]!.toLocaleString('en')} plays`
          : 'Slide over the squares to see when you listen.'}
      </T>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ justifyContent: 'space-around' }}>
          {DAYS.map((d) => (
            <T key={d} kind="small" muted style={{ fontSize: 11, lineHeight: 14 }}>
              {d}
            </T>
          ))}
        </View>
        <View
          style={{ flex: 1 }}
          onLayout={(e) => setSize(e.nativeEvent.layout)}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderGrant={scrub}
          onResponderMove={scrub}
        >
          <View style={{ gap: 2, pointerEvents: 'none' }}>
            {grid.map((row, d) => (
              <View key={DAYS[d]} style={{ flexDirection: 'row', gap: 2 }}>
                {row.map((value, h) => (
                  <View
                    key={h}
                    style={[
                      styles.cell,
                      { backgroundColor: value ? alpha(theme.pop, 0.14 + (value / max) * 0.86) : alpha(theme.ink, 0.07) },
                      active?.[0] === d && active[1] === h && { borderWidth: 1.5, borderColor: theme.ink },
                    ]}
                  />
                ))}
              </View>
            ))}
          </View>
        </View>
      </View>
      <View style={{ flexDirection: 'row', paddingLeft: 32 }}>
        {[0, 6, 12, 18].map((h) => (
          <T key={h} kind="small" muted style={{ flex: 1, fontSize: 11 }}>
            {hourLabel(h)}
          </T>
        ))}
      </View>
    </View>
  )
}

export function GrowBar({ share, delay }: { share: number; delay: number }) {
  const theme = useTheme()
  const grow = useGrow(delay)
  const style = useAnimatedStyle(() => ({ width: `${share * grow.value * 100}%` }))
  return <Animated.View style={[{ height: 8, borderRadius: 4, backgroundColor: theme.pop }, style]} />
}

const styles = StyleSheet.create({
  card: { borderRadius: 26, padding: 16, gap: 12 },
  plot: { height: PLOT, flexDirection: 'row', alignItems: 'flex-end', gap: 2, borderBottomWidth: 1 },
  columnSlot: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  column: { width: '100%', maxWidth: 24, borderTopLeftRadius: 4, borderTopRightRadius: 4, transformOrigin: 'bottom' },
  axis: { flexDirection: 'row', gap: 2, height: 16 },
  axisLabel: { fontSize: 11, lineHeight: 14, minWidth: 40, flexShrink: 0, textAlign: 'center' },
  cell: { flex: 1, height: 18, borderRadius: 5 },
})
