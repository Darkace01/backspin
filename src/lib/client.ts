import { createApi, createSpotifySource } from '../../shared/spotify'
import { accessToken } from './auth'

export const api = createApi(accessToken)
export const spotifySource = createSpotifySource(api)
