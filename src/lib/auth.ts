import { SignInNeeded } from '../../shared/spotify'

const SCOPES = [
  'user-library-read',
  'user-library-modify',
  'user-read-recently-played',
  'user-read-private',
  'user-read-email',
  'user-modify-playback-state',
  'playlist-modify-private',
  'playlist-modify-public',
  'streaming',
]

const TOKEN_KEY = 'backspin.tokens'
const CLIENT_KEY = 'backspin.clientId'
const PENDING_KEY = 'backspin.pending'
const TOKEN_URL = 'https://accounts.spotify.com/api/token'

interface Tokens {
  access: string
  refresh: string
  expiresAt: number
}

export const redirectUri = () => `${location.origin}/callback`

export const clientId = {
  get: () => localStorage.getItem(CLIENT_KEY) ?? (import.meta.env.VITE_SPOTIFY_CLIENT_ID as string | undefined) ?? '',
  set: (value: string) => localStorage.setItem(CLIENT_KEY, value.trim()),
}

function readTokens(): Tokens | null {
  const raw = localStorage.getItem(TOKEN_KEY)
  return raw ? (JSON.parse(raw) as Tokens) : null
}

export const isSignedIn = () => readTokens() !== null
export const signOut = () => localStorage.removeItem(TOKEN_KEY)

function base64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

const randomString = () => base64Url(crypto.getRandomValues(new Uint8Array(48)))

export async function startSignIn(): Promise<void> {
  const verifier = randomString()
  const state = randomString()
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  sessionStorage.setItem(PENDING_KEY, JSON.stringify({ verifier, state }))
  location.assign(
    `https://accounts.spotify.com/authorize?${new URLSearchParams({
      client_id: clientId.get(),
      response_type: 'code',
      redirect_uri: redirectUri(),
      state,
      scope: SCOPES.join(' '),
      code_challenge_method: 'S256',
      code_challenge: base64Url(new Uint8Array(digest)),
    })}`,
  )
}

export async function finishSignIn(): Promise<string | null> {
  if (location.pathname !== '/callback') return null
  const params = new URLSearchParams(location.search)
  const pending = JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? 'null') as { verifier: string; state: string } | null
  sessionStorage.removeItem(PENDING_KEY)
  history.replaceState(null, '', '/')
  if (params.get('error')) return 'Spotify sign-in was cancelled.'
  const code = params.get('code')
  if (!code || !pending || pending.state !== params.get('state')) {
    return 'That sign-in link did not match this browser. Please connect again.'
  }
  try {
    await requestTokens({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri(),
      client_id: clientId.get(),
      code_verifier: pending.verifier,
    })
    return null
  } catch {
    return 'Spotify did not accept the sign-in. Check the Client ID and redirect address, then try again.'
  }
}

async function requestTokens(body: Record<string, string>): Promise<Tokens> {
  const response = await fetch(TOKEN_URL, { method: 'POST', body: new URLSearchParams(body) })
  const data = (await response.json().catch(() => ({}))) as {
    access_token?: string
    refresh_token?: string
    expires_in?: number
    error?: string
  }
  if (data.error === 'invalid_grant') {
    signOut()
    throw new SignInNeeded()
  }
  if (!response.ok || !data.access_token) throw new Error('Spotify could not refresh the sign-in. Try again shortly.')
  const tokens: Tokens = {
    access: data.access_token,
    refresh: data.refresh_token ?? readTokens()?.refresh ?? '',
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
  }
  localStorage.setItem(TOKEN_KEY, JSON.stringify(tokens))
  return tokens
}

let refreshing: Promise<Tokens> | null = null

export async function accessToken(force = false): Promise<string> {
  const tokens = readTokens()
  if (!tokens) throw new SignInNeeded()
  if (!force && tokens.expiresAt > Date.now() + 60_000) return tokens.access
  refreshing ??= requestTokens({
    grant_type: 'refresh_token',
    refresh_token: tokens.refresh,
    client_id: clientId.get(),
  }).finally(() => {
    refreshing = null
  })
  return (await refreshing).access
}
