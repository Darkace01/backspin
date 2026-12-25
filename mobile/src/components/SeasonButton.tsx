import { Pressable, StyleSheet } from 'react-native'
import Animated, { FadeIn, LinearTransition, useAnimatedStyle, withSpring } from 'react-native-reanimated'
import { SEASON_LABEL, type Season } from '../../../shared/seasons'
import { haptics } from '../lib/haptics'
import { useTheme } from '../lib/theme'
import { Icon, T } from './ui'

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

export function SeasonButton({ season, on, onPress }: { season: Season; on: boolean; onPress: () => void }) {
  const theme = useTheme()
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: withSpring(on ? '180deg' : '0deg', { damping: 9 }) }] }))
  return (
    <AnimatedPressable
      layout={LinearTransition.duration(180)}
      accessibilityRole="button"
      accessibilityLabel={SEASON_LABEL[season]}
      accessibilityState={{ selected: on }}
      onPress={() => {
        haptics.tick()
        onPress()
      }}
      style={[styles.button, { backgroundColor: on ? theme.ink : theme.raised, flexGrow: on ? 2.2 : 1 }]}
    >
      <Animated.View style={season === 'autumn' ? undefined : turn}>
        <Icon name={season} size={21} color={on ? theme.bg : theme.ink} />
      </Animated.View>
      {on && (
        <Animated.View entering={FadeIn.duration(180)}>
          <T kind="strong" color={theme.bg} numberOfLines={1} style={{ fontSize: 13.5, lineHeight: 17 }}>
            {SEASON_LABEL[season]}
          </T>
        </Animated.View>
      )}
    </AnimatedPressable>
  )
}

const styles = StyleSheet.create({
  button: { flexBasis: 0, height: 44, borderRadius: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
})
