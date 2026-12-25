import * as SQLite from 'expo-sqlite'
import type { Storage } from '../../../shared/core'
import type { ArtistCatalogue, Coverage, LikedTrack, Play, Track } from '../../../shared/types'

const DAY = 86_400_000
const CHUNK = 1000
type Table = 'liked' | 'plays' | 'tracks' | 'catalogues' | 'settings'
const TABLES: Table[] = ['liked', 'plays', 'tracks', 'catalogues', 'settings']

let connection: Promise<SQLite.SQLiteDatabase> | null = null

const db = () =>
  (connection ??= (async () => {
    const d = await SQLite.openDatabaseAsync('backspin.db')
    await d.execAsync(
      `PRAGMA journal_mode = WAL;${TABLES.map(
        (t) => `CREATE TABLE IF NOT EXISTS ${t} (id TEXT PRIMARY KEY, savedAt INTEGER NOT NULL, json TEXT NOT NULL);`,
      ).join('')}`,
    )
    return d
  })())

let writes: Promise<unknown> = Promise.resolve()

function write(task: (d: SQLite.SQLiteDatabase) => Promise<void>): Promise<void> {
  const next = writes.then(async () => {
    const d = await db()
    await d.withTransactionAsync(() => task(d))
  })
  writes = next.catch(() => undefined)
  return next
}

async function put(d: SQLite.SQLiteDatabase, table: Table, rows: { id: string; value: unknown }[]) {
  for (let i = 0; i < rows.length; i += CHUNK) {
    const chunk = rows.slice(i, i + CHUNK).map((r) => ({ id: r.id, json: JSON.stringify(r.value) }))
    await d.runAsync(
      `INSERT OR REPLACE INTO ${table} (id, savedAt, json)
       SELECT json_extract(value, '$.id'), ?, json_extract(value, '$.json') FROM json_each(?)`,
      [Date.now(), JSON.stringify(chunk)],
    )
  }
}

async function all<T>(table: Table): Promise<T[]> {
  const rows = await (await db()).getAllAsync<{ json: string }>(`SELECT json FROM ${table}`)
  return rows.map((r) => JSON.parse(r.json) as T)
}

async function one<T>(table: Table, id: string, since = 0): Promise<T | undefined> {
  const row = await (await db()).getFirstAsync<{ json: string }>(
    `SELECT json FROM ${table} WHERE id = ? AND savedAt > ?`,
    [id, since],
  )
  return row ? (JSON.parse(row.json) as T) : undefined
}

export const storage: Storage = {
  async loadAll() {
    await write(async (d) => {
      await d.runAsync('DELETE FROM tracks WHERE savedAt < ?', [Date.now() - 30 * DAY])
    })
    const [liked, plays, tracks, coverage, mixtape] = await Promise.all([
      all<LikedTrack>('liked'),
      all<Play>('plays'),
      all<Track>('tracks'),
      one<Coverage[]>('settings', 'coverage'),
      one<Track[]>('settings', 'mixtape'),
    ])
    return {
      liked: liked.sort((a, b) => b.addedAt - a.addedAt),
      plays: plays.sort((a, b) => a.at - b.at),
      tracks,
      coverage: coverage ?? [],
      mixtape: mixtape ?? [],
    }
  },
  saveLiked: (liked) =>
    write(async (d) => {
      await d.runAsync('DELETE FROM liked')
      await put(d, 'liked', liked.map((l) => ({ id: l.track.id, value: l })))
    }),
  savePlays: (plays) =>
    write(async (d) => {
      await d.runAsync('DELETE FROM plays')
      await put(d, 'plays', plays.map((p) => ({ id: p.id, value: p })))
    }),
  addPlays: (plays) => write((d) => put(d, 'plays', plays.map((p) => ({ id: p.id, value: p })))),
  saveTracks: (tracks) => write((d) => put(d, 'tracks', tracks.map((t) => ({ id: t.id, value: t })))),
  saveSetting: (key, value) => write((d) => put(d, 'settings', [{ id: key, value }])),
  loadCatalogue: (id) => one<ArtistCatalogue>('catalogues', id, Date.now() - 7 * DAY),
  saveCatalogue: (catalogue) => write((d) => put(d, 'catalogues', [{ id: catalogue.id, value: catalogue }])),
  eraseEverything: () =>
    write(async (d) => {
      for (const table of TABLES) await d.runAsync(`DELETE FROM ${table}`)
    }),
}
