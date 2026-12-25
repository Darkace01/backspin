export type Season = 'winter' | 'spring' | 'summer' | 'autumn'
export type SeasonChoice = Season | 'all'
export type Hemisphere = 'north' | 'south'

export const SEASONS: Season[] = ['winter', 'spring', 'summer', 'autumn']

export const SEASON_LABEL: Record<SeasonChoice, string> = {
  all: 'Whole year',
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
}

export const FIRST_YEAR = 1950
export const CURRENT_YEAR = new Date().getFullYear()
export const YEARS = Array.from({ length: CURRENT_YEAR - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i)

const MONTHS: Record<Season, number[]> = {
  winter: [1, 2, 12],
  spring: [3, 4, 5],
  summer: [6, 7, 8],
  autumn: [9, 10, 11],
}

const OPPOSITE: Record<Season, Season> = {
  winter: 'summer',
  summer: 'winter',
  spring: 'autumn',
  autumn: 'spring',
}

export function monthsOf(season: Season, hemisphere: Hemisphere): number[] {
  return MONTHS[hemisphere === 'north' ? season : OPPOSITE[season]]
}

export function seasonMonthsLabel(season: SeasonChoice, hemisphere: Hemisphere): string {
  if (season === 'all') return 'January to December'
  const names = monthsOf(season, hemisphere).map((m) =>
    new Date(2000, m - 1, 1).toLocaleString('en', { month: 'long' }),
  )
  return `${names[0]}, ${names[1]} and ${names[2]}`
}

export function releaseYear(date: string): number {
  return Number(date.slice(0, 4)) || 0
}

export function releaseMonth(date: string): number | null {
  const month = Number(date.slice(5, 7))
  return month >= 1 && month <= 12 ? month : null
}

export type Match = 'yes' | 'no' | 'undated'

export function matchRelease(date: string, year: number, season: SeasonChoice, hemisphere: Hemisphere): Match {
  if (releaseYear(date) !== year) return 'no'
  if (season === 'all') return 'yes'
  const month = releaseMonth(date)
  if (month === null) return 'undated'
  return monthsOf(season, hemisphere).includes(month) ? 'yes' : 'no'
}

export function matchMoment(at: number, year: number, season: SeasonChoice, hemisphere: Hemisphere): boolean {
  const date = new Date(at)
  if (date.getFullYear() !== year) return false
  return season === 'all' || monthsOf(season, hemisphere).includes(date.getMonth() + 1)
}

export function periodName(year: number, season: SeasonChoice): string {
  return season === 'all' ? String(year) : `${SEASON_LABEL[season]} ${year}`
}
