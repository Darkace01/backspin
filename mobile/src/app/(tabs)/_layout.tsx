import { Tabs } from 'expo-router/js-tabs'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle, withSpring, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { IconName } from '../../../../shared/icons'
import { Dock } from '../../components/Dock'
import { Icon, T } from '../../components/ui'
import { useApp } from '../../lib/app'
import { haptics } from '../../lib/haptics'
import { prefs } from '../../lib/prefs'
import { paints, useTheme } from '../../lib/theme'
import { useEra } from '../../lib/era'

const TABS: { name: string; label: string; icon: IconName; tint?: string }[] = [
  { name: 'index', label: 'Years', icon: 'dial' },
  { name: 'artists', label: 'Artists', icon: 'people', tint: paints.artists.bg },
  { name: 'stats', label: 'Stats', icon: 'stats', tint: paints.stats.bg },
  { name: 'mixtape', label: 'Mixtape', icon: 'tape', tint: paints.mixtape.bg },
  { name: 'settings', label: 'Settings', icon: 'gear', tint: paints.settings.bg },
]

function Tab({ label, icon, tint, on, badge, onPress }: { label: string; icon: IconName; tint: string; on: boolean; badge: number; onPress: () => void }) {
  const theme = useTheme()
  const pill = useAnimatedStyle(() => ({
    backgroundColor: withTiming(on ? tint : theme.bg),
    transform: [{ scale: withSpring(on ? 1 : 0.9, { damping: 11 }) }],
  }))
  return (
    <Pressable accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={onPress} style={styles.tab}>
      <Animated.View style={[styles.pill, pill]}>
        <Icon name={icon} color={on ? theme.bg : theme.muted} size={24} />
        {badge > 0 && (
          <View style={[styles.badge, { backgroundColor: theme.pop }]}>
            <T kind="small" color={theme.onAccent} style={styles.badgeText}>
              {badge > 99 ? '99+' : badge}
            </T>
          </View>
        )}
      </Animated.View>
      <T kind="small" color={on ? theme.ink : theme.muted} style={{ fontSize: 11.5, lineHeight: 15 }}>
        {label}
      </T>
    </Pressable>
  )
}

export default function TabsLayout() {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const taped = useApp((s) => s.mixtape.length)
  const era = useEra()
  useEffect(() => {
    if (prefs.get('toured')) return
    const timer = setTimeout(() => router.push('/tour'), 500)
    return () => clearTimeout(timer)
  }, [])
  const [barHeight, setBarHeight] = useState(60 + insets.bottom)
  return (
    <View style={{ flex: 1 }}>
      <Tabs
        screenOptions={{ headerShown: false, animation: 'shift', sceneStyle: { backgroundColor: theme.bg } }}
        tabBar={({ state, emitter, navigateToTab }) => (
          <View
            onLayout={(e) => setBarHeight(e.nativeEvent.layout.height)}
            style={[styles.bar, { backgroundColor: theme.bg, paddingBottom: insets.bottom + 4 }]}
          >
            {TABS.map((tab) => {
              const index = state.routes.findIndex((r) => r.name === tab.name)
              const on = state.index === index
              return (
                <Tab
                  key={tab.name}
                  label={tab.label}
                  icon={tab.icon}
                  tint={tab.tint ?? era.theme.bg}
                  on={on}
                  badge={tab.name === 'mixtape' ? taped : 0}
                  onPress={() => {
                    const event = emitter.emit({ type: 'tabPress', target: state.routes[index]!.key, canPreventDefault: true })
                    if (on || event.defaultPrevented) return
                    haptics.tick()
                    navigateToTab(state.routes[index]!.key)
                  }}
                />
              )
            })}
          </View>
        )}
      >
        {TABS.map((tab) => (
          <Tabs.Screen key={tab.name} name={tab.name} />
        ))}
      </Tabs>
      <Dock bottom={barHeight + 8} />
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', paddingTop: 10, paddingHorizontal: 6 },
  tab: { flex: 1, alignItems: 'center', gap: 3, minHeight: 46 },
  pill: { width: 54, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    right: 4,
    top: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 10.5, lineHeight: 13 },
})
