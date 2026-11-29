import Dexie from 'dexie'

/**
 * Local offline store (IndexedDB). Tables are added here as the domain model (E1)
 * and the sync design (E0-6) are built; bump the version for each schema change.
 * Read from React with `useLiveQuery` from `dexie-react-hooks`.
 */
export const db = new Dexie('foxeats')

db.version(1).stores({})
