import { Archivo_400Regular } from '@expo-google-fonts/archivo/400Regular'
import { Archivo_600SemiBold } from '@expo-google-fonts/archivo/600SemiBold'
import { Archivo_700Bold } from '@expo-google-fonts/archivo/700Bold'
import { BowlbyOne_400Regular } from '@expo-google-fonts/bowlby-one/400Regular'
import { DelaGothicOne_400Regular } from '@expo-google-fonts/dela-gothic-one/400Regular'
import { Monoton_400Regular } from '@expo-google-fonts/monoton/400Regular'
import { Orbitron_900Black } from '@expo-google-fonts/orbitron/900Black'
import { RubikMonoOne_400Regular } from '@expo-google-fonts/rubik-mono-one/400Regular'
import { Shrikhand_400Regular } from '@expo-google-fonts/shrikhand/400Regular'
import { Unbounded_900Black } from '@expo-google-fonts/unbounded/900Black'
import { Yellowtail_400Regular } from '@expo-google-fonts/yellowtail/400Regular'
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { actions, player, useApp, usePlayer } from '../lib/app'
import { restoreSignIn } from '../lib/auth'
import { useDark } from '../lib/mode'
import { haptics } from '../lib/haptics'
import { useShakeAnywhere } from '../lib/useShake'
import { useTheme } from '../lib/theme'

void SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  const theme = useTheme()
  const dark = useDark()
  const active = useApp((s) => s.source !== null)
  const [restored, setRestored] = useState(false)
  const [fontsReady, fontError] = useFonts({
    Archivo_400Regular,
    Archivo_600SemiBold,
    Archivo_700Bold,
    BowlbyOne_400Regular,
    DelaGothicOne_400Regular,
    Monoton_400Regular,
    Orbitron_900Black,
    RubikMonoOne_400Regular,
    Shrikhand_400Regular,
    Unbounded_900Black,
    Yellowtail_400Regular,
  })
  const shaking = usePlayer((s) => s.shuffle && s.queue.length > 1)
  useShakeAnywhere(shaking, () => {
    haptics.thump()
    actions.notify({ text: 'Want a different song?', action: { label: 'Next song', run: player.next } })
  })
  const ready = restored && (fontsReady || fontError !== null)

  useEffect(() => {
    void restoreSignIn().then((signedIn) => {
      if (signedIn) void actions.startSpotify()
      setRestored(true)
    })
  }, [])

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync()
  }, [ready])

  if (!ready) return null
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: theme.bg }}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg } }}>
        <Stack.Protected guard={active}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="artist/[id]" />
          <Stack.Screen name="tour" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
          <Stack.Screen name="player" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        </Stack.Protected>
        <Stack.Protected guard={!active}>
          <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
        </Stack.Protected>
        <Stack.Screen name="callback" options={{ animation: 'none' }} />
      </Stack>
    </GestureHandlerRootView>
  )
}
