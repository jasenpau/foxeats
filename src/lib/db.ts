import Dexie from 'dexie'

/**
 * Local offline store (IndexedDB). Bump the version for each schema change.
 */
export const db = new Dexie('foxeats')

db.version(1).stores({})
