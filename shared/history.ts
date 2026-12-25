import type { Coverage, Play } from './types'

interface ExtendedRow {
  ts?: string
  ms_played?: number
  master_metadata_track_name?: string | null
  master_metadata_album_artist_name?: string | null
  master_metadata_album_album_name?: string | null
  spotify_track_uri?: string | null
  skipped?: boolean | null
}

interface AccountDataRow {
  endTime?: string
  artistName?: string
  trackName?: string
  msPlayed?: number
}

const MIN_PLAY_MS = 30_000

export function parseHistoryFile(text: string): { plays: Play[]; coverage: Coverage | null } {
  const rows: unknown = JSON.parse(text)
  if (!Array.isArray(rows)) return { plays: [], coverage: null }
  const plays = rows.map(toPlay).filter((p): p is Play => p !== null)
  if (plays.length === 0) return { plays, coverage: null }
  let from = Infinity
  let to = -Infinity
  for (const play of plays) {
    from = Math.min(from, play.at)
    to = Math.max(to, play.at)
  }
  return { plays, coverage: { from, to } }
}

function toPlay(row: ExtendedRow & AccountDataRow): Play | null {
  if (!row || typeof row !== 'object') return null
  if (row.ts && row.master_metadata_track_name) {
    const at = Date.parse(row.ts)
    if (Number.isNaN(at)) return null
    const trackId = row.spotify_track_uri?.split(':')[2] ?? ''
    const ms = row.ms_played ?? 0
    return {
      id: `${at}:${trackId || row.master_metadata_track_name}`,
      trackId,
      name: row.master_metadata_track_name,
      artist: row.master_metadata_album_artist_name ?? 'Unknown artist',
      album: row.master_metadata_album_album_name ?? '',
      at,
      ms,
      skipped: row.skipped === true || ms < MIN_PLAY_MS,
      origin: 'import',
    }
  }
  if (row.endTime && row.trackName) {
    const at = Date.parse(`${row.endTime.replace(' ', 'T')}:00Z`)
    if (Number.isNaN(at)) return null
    const ms = row.msPlayed ?? 0
    return {
      id: `${at}:${row.trackName}`,
      trackId: '',
      name: row.trackName,
      artist: row.artistName ?? 'Unknown artist',
      album: '',
      at,
      ms,
      skipped: ms < MIN_PLAY_MS,
      origin: 'import',
    }
  }
  return null
}

export function mergePlays(existing: Play[], incoming: Play[], coverage: Coverage[]): Play[] {
  const merged = new Map<string, Play>()
  for (const play of [...existing, ...incoming]) {
    const covered = play.origin === 'spotify' && coverage.some((c) => play.at >= c.from && play.at <= c.to)
    if (!covered) merged.set(play.id, play)
  }
  return [...merged.values()].sort((a, b) => a.at - b.at)
}
