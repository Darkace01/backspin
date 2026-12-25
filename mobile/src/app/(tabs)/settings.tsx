import { router } from 'expo-router'
import * as DocumentPicker from 'expo-document-picker'
import { File } from 'expo-file-system'
import { useState } from 'react'
import { Alert, Linking, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, Chips, GUTTER, painted, T } from '../../components/ui'
import { actions, useApp } from '../../lib/app'
import { haptics } from '../../lib/haptics'
import { setMode, useMode } from '../../lib/mode'
import { paints, useTheme } from '../../lib/theme'
import { useScrollTicks } from '../../lib/useScrollTicks'

export default painted(paints.settings, function Settings() {
  const ticks = useScrollTicks()
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const name = useApp((s) => s.name)
  const busy = useApp((s) => s.busy)
  const hemisphere = useApp((s) => s.hemisphere)
  const likes = useApp((s) => s.liked.length)
  const plays = useApp((s) => s.plays.length)
  const mode = useMode()
  const [feel, setFeel] = useState(haptics.strength())

  const pick = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: 'application/json', multiple: true, copyToCacheDirectory: true })
      if (result.canceled) return
      const files = result.assets.map((asset) => ({ name: asset.name, file: new File(asset.uri) }))
      await actions.importHistory(files.map(({ name: title, file }) => ({ name: title, text: () => file.text() })))
      for (const { file } of files) file.delete()
      haptics.success()
    } catch (error) {
      actions.fail(error)
    }
  }

  const disconnect = () =>
    Alert.alert('Disconnect Spotify?', 'This signs you out and deletes everything Backspin stored on this phone, including imported history. Your Spotify account and saved playlists are not touched.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Disconnect and delete', style: 'destructive', onPress: () => void actions.disconnect().catch(actions.fail) },
    ])

  return (
    <ScrollView {...ticks} contentContainerStyle={[styles.page, { paddingTop: insets.top + 18 }]}>
      <T kind="title" accessibilityRole="header">
        Settings
      </T>
      <T muted>
        {name ? `Connected to Spotify as ${name}.` : 'Connecting to Spotify…'} {likes.toLocaleString('en')} liked songs, {plays.toLocaleString('en')} plays.
        {busy ? ` ${busy}…` : ''}
      </T>

      <View style={[styles.section, { backgroundColor: theme.card }]}>
        <T kind="heading">Vibration</T>
        <T muted>Feel the year wheel, scrolling and swipes.</T>
        <Chips
          value={feel}
          onChange={(value) => {
            setFeel(value)
            haptics.setStrength(value)
          }}
          options={[
            { value: 'off', label: 'Off' },
            { value: 'light', label: 'Light' },
            { value: 'strong', label: 'Strong' },
          ]}
        />
      </View>

      <View style={[styles.section, { backgroundColor: theme.card }]}>
        <T kind="heading">Appearance</T>
        <Chips
          value={mode}
          onChange={setMode}
          options={[
            { value: 'system', label: 'Match phone' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
        />
      </View>

      <View style={[styles.section, { backgroundColor: theme.card }]}>
        <T kind="heading">Seasons</T>
        <Chips
          value={hemisphere}
          onChange={actions.setHemisphere}
          options={[
            { value: 'north', label: 'Summer in June' },
            { value: 'south', label: 'Summer in December' },
          ]}
        />
      </View>

      <View style={[styles.section, { backgroundColor: theme.card }]}>
        <T kind="heading">Fill in your past listening</T>
        <T>
          Spotify only tells apps about your last 50 plays, and Backspin checks while it's open. For everything else, ask Spotify for your extended
          streaming history. They email you a zip file, which can take a few weeks.
        </T>
        <T>Unzip it on your phone, then choose every JSON file whose name starts with "Streaming_History_Audio".</T>
        <Button label="Ask Spotify for my history" icon="link" onPress={() => void Linking.openURL('https://www.spotify.com/account/privacy/')} />
        <Button primary label="Choose history files" disabled={busy !== null} onPress={() => void pick()} />
      </View>

      <View style={[styles.section, { backgroundColor: theme.card }]}>
        <T kind="heading">Your account</T>
        <Button label="Show me around again" onPress={() => router.push('/tour')} />
        <Button label="Privacy policy" icon="link" onPress={() => void Linking.openURL('https://darkace01.github.io/backspin/privacy/')} />
        <Button label="Check Spotify now" disabled={busy !== null} onPress={() => void actions.sync()} />
        <Button label="Disconnect and delete my data" onPress={disconnect} />
      </View>
    </ScrollView>
  )
})

const styles = StyleSheet.create({
  page: { paddingHorizontal: GUTTER, paddingBottom: 170, gap: 12 },
  section: { gap: 12, padding: 18, borderRadius: 26 },
})
