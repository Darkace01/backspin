import { openDB, type DBSchema } from 'idb'
import type { ArtistCatalogue, Coverage, LikedTrack, Play, Track } from '../../shared/types'

interface Schema extends DBSchema {
  liked: { key: string; value: LikedTrack & { id: string } }
  plays: { key: string; value: Play }
  tracks: { key: string; value: { id: string; track: Track; cachedAt: number }; indexes: { cachedAt: number } }
  catalogues: { key: string; value: ArtistCatalogue }
  settings: { key: string; value: unknown }
}

const DAY = 86_400_000
const open = () =>
  openDB<Schema>('backspin', 1, {
    upgrade(db) {
      db.createObjectStore('liked', { keyPath: 'id' })
      db.createObjectStore('plays', { keyPath: 'id' })
      db.createObjectStore('tracks', { keyPath: 'id' }).createIndex('cachedAt', 'cachedAt')
      db.createObjectStore('catalogues', { keyPath: 'id' })
      db.createObjectStore('settings')
    },
  })

let connection: ReturnType<typeof open> | null = null
const db = () => (connection ??= open())

export async function loadAll() {
  const d = await db()
  const stale = d.transaction('tracks', 'readwrite')
  let cursor = await stale.store.index('cachedAt').openCursor(IDBKeyRange.upperBound(Date.now() - 30 * DAY))
  while (cursor) {
    await cursor.delete()
    cursor = await cursor.continue()
  }
  await stale.done
  const [liked, plays, tracks, coverage, mixtape] = await Promise.all([
    d.getAll('liked'),
    d.getAll('plays'),
    d.getAll('tracks'),
    d.get('settings', 'coverage'),
    d.get('settings', 'mixtape'),
  ])
  return {
    liked: liked.map(({ track, addedAt }) => ({ track, addedAt })).sort((a, b) => b.addedAt - a.addedAt),
    plays: plays.sort((a, b) => a.at - b.at),
    tracks: tracks.map((t) => t.track),
    coverage: (coverage ?? []) as Coverage[],
    mixtape: (mixtape ?? []) as Track[],
  }
}

export async function saveLiked(liked: LikedTrack[]) {
  const tx = (await db()).transaction('liked', 'readwrite')
  void tx.store.clear()
  for (const entry of liked) void tx.store.put({ ...entry, id: entry.track.id })
  await tx.done
}

export async function savePlays(plays: Play[]) {
  const tx = (await db()).transaction('plays', 'readwrite')
  void tx.store.clear()
  for (const play of plays) void tx.store.put(play)
  await tx.done
}

export async function addPlays(plays: Play[]) {
  const tx = (await db()).transaction('plays', 'readwrite')
  for (const play of plays) void tx.store.put(play)
  await tx.done
}

export async function saveTracks(tracks: Track[]) {
  const tx = (await db()).transaction('tracks', 'readwrite')
  for (const track of tracks) void tx.store.put({ id: track.id, track, cachedAt: Date.now() })
  await tx.done
}

export async function saveSetting(key: 'coverage' | 'mixtape', value: unknown) {
  await (await db()).put('settings', value, key)
}

export async function loadCatalogue(id: string): Promise<ArtistCatalogue | undefined> {
  const found = await (await db()).get('catalogues', id)
  return found && found.cachedAt > Date.now() - 7 * DAY ? found : undefined
}

export async function saveCatalogue(catalogue: ArtistCatalogue) {
  await (await db()).put('catalogues', catalogue)
}

export async function eraseEverything() {
  const d = await db()
  await Promise.all((['liked', 'plays', 'tracks', 'catalogues', 'settings'] as const).map((s) => d.clear(s)))
}
