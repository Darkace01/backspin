import Storage from 'expo-sqlite/kv-store'

export const prefs = {
  get: (key: string): string | null => Storage.getItemSync(`pref.${key}`),
  set: (key: string, value: string) => Storage.setItemSync(`pref.${key}`, value),
}
