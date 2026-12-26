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

/**
 * Local offline store (IndexedDB). Tables have the same names and fields as the
 * PocketBase collections. Bump the version for each schema change.
 *
 * Only indexed fields are listed below, not all fields. Booleans can't be
 * indexed, so filter out `deleted` records in the query.
 */
export const db = new Dexie('foxeats') as Dexie & {
  user_settings: Table<UserSettings, string>
  food_items: Table<FoodItem, string>
  recipes: Table<Recipe, string>
  recipe_ingredients: Table<RecipeIngredient, string>
  food_log_entries: Table<FoodLogEntry, string>
  exercise_entries: Table<ExerciseEntry, string>
  weight_entries: Table<WeightEntry, string>
}

db.version(2).stores({
  user_settings: 'id, &user',
  food_items: 'id, created_by, barcode',
  recipes: 'id, owner',
  recipe_ingredients: 'id, recipe',
  food_log_entries: 'id, [user+date]',
  exercise_entries: 'id, [user+date]',
  weight_entries: 'id, [user+date]',
})
