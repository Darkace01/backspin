import { useEffect, useState } from 'react'
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { Track } from '../../../shared/types'
import { actions } from '../lib/app'
import { haptics } from '../lib/haptics'
import { useTheme } from '../lib/theme'
import { SpotifyLink, SpotifyLogo } from './Spotify'
import { Button, Field, GUTTER, Icon, IconButton, T } from './ui'

export interface PlaylistDraft {
  name: string
  description: string
  tracks: Track[]
}

export function PlaylistSheet({ draft, onClose }: { draft: PlaylistDraft | null; onClose: () => void }) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const [name, setName] = useState('')
  const [removed, setRemoved] = useState<Set<string>>(new Set())
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!draft) return
    setName(draft.name)
    setRemoved(new Set())
  }, [draft])

  const chosen = draft?.tracks.filter((t) => t.uri && !removed.has(t.id)) ?? []

  return (
    <Modal visible={draft !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.sheet, { backgroundColor: theme.bg, paddingTop: Platform.OS === 'ios' ? 18 : insets.top + 10, paddingBottom: insets.bottom + 12 }]}
      >
        <View style={styles.head}>
          <T kind="title" style={{ fontSize: 26, lineHeight: 36 }}>Make a playlist</T>
          <IconButton name="close" label="Close" onPress={onClose} />
        </View>
        <Field value={name} onChangeText={setName} maxLength={100} accessibilityLabel="Playlist name" />
        <T kind="small" muted>
          {chosen.length} {chosen.length === 1 ? 'song' : 'songs'}. Tap any you don't want.
        </T>
        <View style={{ marginLeft: -12 }}>
          <SpotifyLogo />
        </View>
        <FlatList
          data={draft?.tracks ?? []}
          keyExtractor={(t, i) => `${t.id}-${i}`}
          style={{ flex: 1 }}
          renderItem={({ item }) => {
            const on = !removed.has(item.id)
            return (
              <View style={styles.line}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                style={[styles.pick, { opacity: on ? 1 : 0.4 }]}
                onPress={() => {
                  haptics.tick()
                  const next = new Set(removed)
                  if (!next.delete(item.id)) next.add(item.id)
                  setRemoved(next)
                }}
              >
                <View style={[styles.box, { borderColor: theme.accent, backgroundColor: on ? theme.accent : 'transparent' }]}>
                  {on && <Icon name="check" size={16} color={theme.onAccent} />}
                </View>
                <View style={{ flex: 1 }}>
                  <T numberOfLines={1}>{item.name}</T>
                  <T kind="small" muted numberOfLines={1}>
                    {item.artists.map((a) => a.name).join(', ')}
                  </T>
                </View>
              </Pressable>
              <SpotifyLink path={`track/${item.id}`} name={item.name} />
              </View>
            )
          }}
        />
        <Button
          primary
          label={saving ? 'Saving…' : 'Save to Spotify'}
          disabled={saving || chosen.length === 0 || !name.trim()}
          onPress={async () => {
            setSaving(true)
            const saved = await actions.savePlaylist(name.trim(), draft?.description ?? '', chosen)
            setSaving(false)
            onClose()
            if (saved) haptics.success()
            else haptics.warn()
          }}
        />
        <Button
          label="Keep as a temporary mixtape"
          disabled={chosen.length === 0}
          onPress={() => {
            actions.addToMixtape(chosen)
            onClose()
          }}
        />
      </KeyboardAvoidingView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  sheet: { flex: 1, paddingHorizontal: GUTTER, gap: 12 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  line: { flexDirection: 'row', alignItems: 'center' },
  pick: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
})
