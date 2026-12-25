import type { Storage } from '../../../shared/core'

const nothing = async () => undefined

export const storage: Storage = {
  loadAll: async () => ({ liked: [], plays: [], tracks: [], coverage: [], mixtape: [] }),
  saveLiked: nothing,
  savePlays: nothing,
  addPlays: nothing,
  saveTracks: nothing,
  saveSetting: nothing,
  loadCatalogue: nothing,
  saveCatalogue: nothing,
  eraseEverything: nothing,
}
