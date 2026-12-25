export const prefs = {
  get: (key: string): string | null => (typeof localStorage === 'undefined' ? null : localStorage.getItem(`pref.${key}`)),
  set: (key: string, value: string) => localStorage.setItem(`pref.${key}`, value),
}
