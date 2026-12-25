import { createContext, useContext } from 'react'

const mix = (from: string, to: string, amount: number) =>
  '#' +
  [1, 3, 5]
    .map((i) => {
      const a = parseInt(from.slice(i, i + 2), 16)
      const b = parseInt(to.slice(i, i + 2), 16)
      return Math.round(a + (b - a) * amount)
        .toString(16)
        .padStart(2, '0')
    })
    .join('')

const paint = (bg: string, ink: string, pop: string, second: string, surface = mix(bg, '#ffffff', 0.45), card = surface) => ({
  dark: false,
  bg,
  ink,
  pop,
  second,
  surface,
  card,
  raised: mix(bg, ink, 0.14),
  muted: mix(ink, bg, 0.2),
  line: mix(bg, ink, 0.24),
  accent: ink,
  onAccent: bg,
})

export type Theme = ReturnType<typeof paint>

const dimmed = new Map<Theme, Theme>()

export const dim = (theme: Theme): Theme => {
  const known = dimmed.get(theme)
  if (known) return known
  const bg = mix('#120c0e', theme.bg, 0.1)
  const ink = mix(theme.bg, '#ffffff', 0.62)
  const pop = parseInt(theme.pop.slice(3, 5), 16) < 0x30 ? mix(theme.pop, theme.bg, 0.6) : theme.pop
  const made: Theme = { ...paint(bg, ink, pop, theme.second, mix(bg, theme.bg, 0.22), mix(bg, theme.bg, 0.12)), dark: true }
  dimmed.set(theme, made)
  return made
}

export const night = paint('#1d1416', '#fff3e2', '#ff6a3d', '#ffc928', '#35272a')

export const paints = {
  artists: paint('#ff7a55', '#2b0d12', '#ffd23f', '#fff0dc'),
  stats: paint('#ffcb2b', '#2a1608', '#f0442e', '#fff6dd'),
  mixtape: paint('#ff97bb', '#33091f', '#e8352b', '#fff1d6'),
  settings: paint('#efe9e1', '#231a18', '#f0642f', '#ffffff', '#e8dfd3', '#ffffff'),
  welcome: paint('#f57a2c', '#2c0f0b', '#8c1c2c', '#ffdb8f'),
}

export type EraObject = 'single' | 'radio' | 'album' | 'cassette' | 'disc' | 'mp3' | 'phone' | 'headphones'

export interface Era {
  decade: number
  title: string
  object: EraObject
  theme: Theme
  font: string
  ems: number
}

export const ERAS: Era[] = [
  { decade: 1950, title: 'Jukebox years', object: 'single', theme: paint('#f8b4bd', '#2d0f1a', '#d92f2f', '#fff2d9'), font: 'Yellowtail_400Regular', ems: 1.6 },
  { decade: 1960, title: 'Transistor years', object: 'radio', theme: paint('#fbbd23', '#2a1207', '#e2401f', '#fff4d6'), font: 'BowlbyOne_400Regular', ems: 3.05 },
  { decade: 1970, title: 'Album years', object: 'album', theme: paint('#f57a2c', '#2c0f0b', '#8c1c2c', '#ffdb8f'), font: 'Shrikhand_400Regular', ems: 2.8 },
  { decade: 1980, title: 'Cassette years', object: 'cassette', theme: paint('#ff6b9f', '#33051f', '#ffe14d', '#fff0e8'), font: 'Monoton_400Regular', ems: 2.95 },
  { decade: 1990, title: 'CD years', object: 'disc', theme: paint('#4fc873', '#0b2616', '#ff5a36', '#fff27a'), font: 'RubikMonoOne_400Regular', ems: 3.4 },
  { decade: 2000, title: 'MP3 years', object: 'mp3', theme: paint('#ebe6df', '#241c1a', '#ff6a1f', '#ffffff', '#ffffff'), font: 'Orbitron_900Black', ems: 2.95 },
  { decade: 2010, title: 'Streaming years', object: 'phone', theme: paint('#d5a8f2', '#2a0a38', '#ff5a3c', '#fdf3a7'), font: 'Unbounded_900Black', ems: 3.35 },
  { decade: 2020, title: 'Headphone years', object: 'headphones', theme: paint('#cdee3f', '#1c230a', '#ff4f7b', '#ffffff'), font: 'DelaGothicOne_400Regular', ems: 3.3 },
]

export const eraOf = (year: number): Era => ERAS[Math.min(ERAS.length - 1, Math.max(0, Math.floor((year - ERAS[0]!.decade) / 10)))]!

export const paintFor = (key: string): Theme => {
  let hash = 0
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return ERAS[hash % ERAS.length]!.theme
}

export const Paint = createContext<Theme>(night)
export const useTheme = (): Theme => useContext(Paint)

export const fonts = {
  regular: 'Archivo_400Regular',
  semibold: 'Archivo_600SemiBold',
  bold: 'Archivo_700Bold',
  display: 'BowlbyOne_400Regular',
}

export const alpha = (hex: string, opacity: number) =>
  hex +
  Math.round(opacity * 255)
    .toString(16)
    .padStart(2, '0')
