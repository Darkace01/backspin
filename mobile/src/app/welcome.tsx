import { useState } from 'react'
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ToastView } from '../components/Dock'
import { SeasonSky } from '../components/SeasonSky'
import { Button, GUTTER, painted, T } from '../components/ui'
import { Vinyl } from '../components/Vinyl'
import { actions } from '../lib/app'
import { clientId, inExpoGo, signIn } from '../lib/auth'
import { haptics } from '../lib/haptics'
import { paints, useTheme } from '../lib/theme'

const nothing = () => undefined

export default painted(paints.welcome, function Welcome() {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const [busy, setBusy] = useState(false)
  const record = Math.min(300, width * 0.66)

  const connect = async () => {
    setBusy(true)
    try {
      if ((await signIn()) === 'done') {
        haptics.success()
        void actions.startSpotify()
      }
    } catch (error) {
      haptics.warn()
      actions.fail(error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <SeasonSky season="summer" />
      <ScrollView contentContainerStyle={[styles.page, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 90 }]}>
        <Animated.View entering={FadeInDown.springify().damping(16)} style={{ alignItems: 'center' }}>
          {[1.9, 1.62, 1.34].map((ring, i) => (
            <View key={ring} style={[styles.ring, { width: record * ring, height: record * ring, top: (record * (1 - ring)) / 2, backgroundColor: [paints.welcome.pop, '#fbb03b', paints.welcome.second][i] }]} />
          ))}
          <Vinyl size={record} playing accent={theme.pop} onScratch={nothing} onRelease={nothing} />
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(120).springify().damping(16)} style={{ gap: 12, paddingTop: record * 0.46 }}>
          <T kind="title" style={{ fontSize: 42, lineHeight: 50 }}>
            Spin back to any year of music.
          </T>
          <T>Scroll through years and seasons, find every song your favourite artists appear on, and see what your listening says about you.</T>
          {inExpoGo || !clientId ? (
            <T kind="strong">
              {inExpoGo ? 'Spotify sign-in needs the installed Backspin app, not Expo Go.' : 'This build has no Spotify Client ID. Add it to mobile/.env and build again.'}
            </T>
          ) : (
            <Button primary label={busy ? 'Connecting…' : 'Connect Spotify'} disabled={busy} style={{ minHeight: 60, borderRadius: 30 }} onPress={() => void connect()} />
          )}
          <T kind="small" muted>
            Everything Backspin learns stays on this phone. Disconnecting deletes it.
          </T>
        </Animated.View>
      </ScrollView>
      <View style={[styles.toast, { bottom: insets.bottom + 14 }]}>
        <ToastView />
      </View>
    </View>
  )
})

const styles = StyleSheet.create({
  page: { paddingHorizontal: GUTTER, gap: 24, overflow: 'hidden' },
  ring: { position: 'absolute', borderRadius: 999 },
  toast: { position: 'absolute', left: 12, right: 12 },
})
