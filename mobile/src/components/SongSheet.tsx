import { useFocusEffect } from 'expo-router'
import { useCallback, type ReactNode } from 'react'
import { BackHandler, StyleSheet, View } from 'react-native'
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler'
import Animated, { SlideInDown, SlideOutDown, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { useTheme } from '../lib/theme'
import { GUTTER, RoundButton, T } from './ui'

const CLOSE_AT = 120

export function SongSheet({ title, detail, top, onClose, children }: { title: string; detail: string; top: number; onClose: () => void; children: ReactNode }) {
  const theme = useTheme()
  const pull = useSharedValue(0)
  useFocusEffect(
    useCallback(() => {
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        onClose()
        return true
      })
      return () => back.remove()
    }, [onClose]),
  )
  const pan = usePanGesture({
    onUpdate: (event) => {
      pull.value = Math.max(0, event.translationY)
    },
    onFinalize: () => {
      if (pull.value > CLOSE_AT) scheduleOnRN(onClose)
      else pull.value = withSpring(0, { damping: 20 })
    },
  })
  const pulled = useAnimatedStyle(() => ({ transform: [{ translateY: pull.value }] }))
  return (
    <Animated.View entering={SlideInDown.duration(320)} exiting={SlideOutDown.duration(220)} style={StyleSheet.absoluteFill}>
      <Animated.View style={[styles.sheet, { backgroundColor: theme.bg, paddingTop: top }, pulled]}>
        <GestureDetector gesture={pan}>
          <View style={styles.head}>
            <View style={[styles.grip, { backgroundColor: theme.line }]} />
            <View style={{ flex: 1 }}>
              <T kind="title" numberOfLines={1} accessibilityRole="header" style={{ fontSize: 28, lineHeight: 36 }}>
                {title}
              </T>
              <T kind="small" muted numberOfLines={1}>
                {detail}
              </T>
            </View>
            <RoundButton name="down" label="Back to the years" size={48} onPress={onClose} />
          </View>
        </GestureDetector>
        {children}
      </Animated.View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: GUTTER, paddingTop: 18, paddingBottom: 12 },
  grip: { position: 'absolute', top: 6, left: '50%', width: 44, height: 5, borderRadius: 3 },
})
