import Dexie, { type Table } from 'dexie'
import type {
  ExerciseEntry,
  FoodItem,
  FoodLogEntry,
  Recipe,
  RecipeIngredient,
  UserSettings,
  WeightEntry,
} from '@/lib/models'
import { pb } from '@/lib/pocketbase'

/** Synced tables. They have the same names and fields as the PocketBase collections. */
export interface SyncedTables {
  user_settings: UserSettings
  food_items: FoodItem
  recipes: Recipe
  recipe_ingredients: RecipeIngredient
  food_log_entries: FoodLogEntry
  exercise_entries: ExerciseEntry
  weight_entries: WeightEntry
}

export type TableName = keyof SyncedTables

/** In push order: a recipe must reach the server before its ingredients. */
export const SYNCED_TABLES: TableName[] = [
  'user_settings',
  'food_items',
  'recipes',
  'recipe_ingredients',
  'food_log_entries',
  'exercise_entries',
  'weight_entries',
]

/** Marks a record with local changes that the server doesn't have yet. */
export interface OutboxItem {
  table: TableName
  id: string
}

/** How far a table has been pulled. Missing until its first pull has finished. */
export interface SyncCursor {
  table: TableName
  /** Latest server `updated` seen; empty if the server had no records. */
  updated: string
}

export type FoxeatsDb = Dexie & { [N in TableName]: Table<SyncedTables[N], string> } & {
  outbox: Table<OutboxItem, [TableName, string]>
  sync_cursors: Table<SyncCursor, TableName>
}

/**
 * Opens a user's local offline store (IndexedDB). Bump the version for each schema change.
 *
 * Only indexed fields are listed below, not all fields. Booleans can't be
 * indexed, so filter out `deleted` records in the query.
 */
export function openDb(userId: string): FoxeatsDb {
  const db = new Dexie(`foxeats-${userId}`) as FoxeatsDb
  db.version(1).stores({
    user_settings: 'id',
    food_items: 'id, created_by, barcode',
    recipes: 'id, owner',
    recipe_ingredients: 'id, recipe',
    food_log_entries: 'id, [user+date]',
    exercise_entries: 'id, [user+date]',
    weight_entries: 'id, [user+date]',
    outbox: '[table+id]',
    sync_cursors: 'table',
  })
  return db
}

const databases = new Map<string, FoxeatsDb>()

/**
 * The signed-in user's local store. Each account has its own, so people sharing a
 * device don't see each other's data, and logging out keeps unsynced changes.
 */
export function currentDb(): FoxeatsDb {
  const userId = pb.authStore.record?.id
  if (!userId) throw new Error('Not signed in')
  let db = databases.get(userId)
  if (!db) {
    db = openDb(userId)
    databases.set(userId, db)
  }
  return db
}
