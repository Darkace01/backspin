export interface ArtistRef {
  id: string
  name: string
}

export interface Track {
  id: string
  uri: string
  name: string
  artists: ArtistRef[]
  album: { id: string; name: string; image?: string }
  releaseDate: string
  durationMs: number
  explicit: boolean
}

export interface LikedTrack {
  track: Track
  addedAt: number
}

export interface Play {
  id: string
  trackId: string
  name: string
  artist: string
  album: string
  at: number
  ms: number
  skipped: boolean
  origin: 'spotify' | 'import'
}

export interface Coverage {
  from: number
  to: number
}

export interface CataloguePage {
  tracks: Track[]
  next: number | null
  undated: number
}

export interface ArtistCatalogue {
  id: string
  tracks: Track[]
  releasesLoaded: number
  releasesTotal: number
  ownNext: number | null
  guestNext: number | null
  cachedAt: number
}

export interface CatalogueQuery {
  year: number
  season: import('./seasons').SeasonChoice
  hemisphere: import('./seasons').Hemisphere
  genre: string
  text: string
}

export interface MusicSource {
  kind: 'spotify' | 'demo'
  profileName(): Promise<string>
  searchCatalogue(query: CatalogueQuery, offset: number): Promise<CataloguePage>
  liked(known: LikedTrack[], onProgress: (done: number, total: number) => void): Promise<LikedTrack[]>
  recentPlays(): Promise<{ plays: Play[]; tracks: Track[] }>
  tracksById(ids: string[]): Promise<Track[]>
  artistImage?(artistId: string): Promise<string | null>
  artistCatalogue(
    artistId: string,
    previous: ArtistCatalogue | undefined,
    onProgress: (partial: ArtistCatalogue) => void,
  ): Promise<ArtistCatalogue>
  setLiked(track: Track, liked: boolean): Promise<void>
  createPlaylist(name: string, description: string, tracks: Track[]): Promise<string | null>
}
