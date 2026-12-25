import { AuthRequest, exchangeCodeAsync, makeRedirectUri, refreshAsync, TokenError, type TokenResponse } from 'expo-auth-session'
import Constants, { ExecutionEnvironment } from 'expo-constants'
import * as SecureStore from 'expo-secure-store'
import { SignInNeeded } from '../../../shared/spotify'

const TOKEN_KEY = 'backspin.tokens'
const DISCOVERY = {
  authorizationEndpoint: 'https://accounts.spotify.com/authorize',
  tokenEndpoint: 'https://accounts.spotify.com/api/token',
}
const SCOPES = [
  'user-library-read',
  'user-library-modify',
  'user-read-recently-played',
  'user-read-private',
  'user-read-playback-state',
  'user-modify-playback-state',
  'playlist-modify-private',
  'playlist-modify-public',
]

interface Tokens {
  access: string
  refresh: string
  expiresAt: number
}

let tokens: Tokens | null = null
let refreshing: Promise<Tokens> | null = null

export const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient
export const redirectUri = 'backspin://callback'

export const clientId = process.env.EXPO_PUBLIC_SPOTIFY_CLIENT_ID ?? ''

export async function restoreSignIn(): Promise<boolean> {
  const raw = await SecureStore.getItemAsync(TOKEN_KEY).catch(() => null)
  tokens = raw ? (JSON.parse(raw) as Tokens) : null
  return tokens !== null
}

export async function signOut() {
  tokens = null
  await SecureStore.deleteItemAsync(TOKEN_KEY)
}

async function keep(response: TokenResponse): Promise<Tokens> {
  tokens = {
    access: response.accessToken,
    refresh: response.refreshToken ?? tokens?.refresh ?? '',
    expiresAt: Date.now() + (response.expiresIn ?? 3600) * 1000,
  }
  await SecureStore.setItemAsync(TOKEN_KEY, JSON.stringify(tokens))
  return tokens
}

export async function signIn(): Promise<'done' | 'cancelled'> {
  const request = new AuthRequest({
    clientId,
    scopes: SCOPES,
    redirectUri: makeRedirectUri({ native: redirectUri }),
    usePKCE: true,
  })
  const result = await request.promptAsync(DISCOVERY)
  if (result.type === 'cancel' || result.type === 'dismiss') return 'cancelled'
  if (result.type !== 'success' || !result.params.code) {
    throw new Error(`Spotify did not accept the sign-in. Check that ${redirectUri} is a redirect address in your Spotify dashboard, then try again.`)
  }
  await keep(
    await exchangeCodeAsync(
      {
        clientId,
        code: result.params.code,
        redirectUri: request.redirectUri,
        extraParams: { code_verifier: request.codeVerifier ?? '' },
      },
      DISCOVERY,
    ),
  )
  return 'done'
}

async function refresh(current: Tokens): Promise<Tokens> {
  try {
    return await keep(await refreshAsync({ clientId, refreshToken: current.refresh }, DISCOVERY))
  } catch (error) {
    if (error instanceof TokenError && error.code === 'invalid_grant') {
      await signOut()
      throw new SignInNeeded()
    }
    throw new Error('Spotify could not refresh the sign-in. Check your connection and try again.')
  }
}

export async function accessToken(force = false): Promise<string> {
  if (!tokens) throw new SignInNeeded()
  if (!force && tokens.expiresAt > Date.now() + 60_000) return tokens.access
  refreshing ??= refresh(tokens).finally(() => {
    refreshing = null
  })
  return (await refreshing).access
}
