/**
 * Domain model, as described in docs/database_er.md. Field and enum names match
 * the PocketBase collections (pocketbase/pb_migrations), so records can be
 * stored locally and synced without mapping.
 *
 * Numbers are never null: an optional number that isn't set is 0.
 */

export const NUTRIENTS = ['kcal', 'protein', 'carbs', 'fat', 'sugar', 'fibre'] as const
export const MEALS = ['breakfast', 'lunch', 'dinner', 'snacks'] as const

export type Nutrient = (typeof NUTRIENTS)[number]
export type Meal = (typeof MEALS)[number]
export const MEAL_LABELS: Record<Meal, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snacks: 'Snacks',
}

export type Role = 'user' | 'admin'
export type Basis = 'per_100g' | 'per_item'
export type Unit = 'g' | 'serving' | 'item' | 'portion'
export type FoodOrigin = 'manual_entry' | 'open_food_facts' | 'usda' | 'ai_estimate' | 'quick_add'
export type SourceType = 'food_item' | 'recipe' | 'database' | 'quick_add' | 'ai'

/** The fixed nutrient set. kcal is a whole number, the rest are grams. */
export type Nutrients = Record<Nutrient, number>

/** Nutrient values per 100 g or per item. */
export interface NutrientBasis extends Nutrients {
  basis: Basis
  /** Grams. Only used with `per_100g`; 0 = not set. */
  serving_size: number
}

/** An amount of something with known nutrient values. */
export interface Measured extends NutrientBasis {
  amount: number
  unit: Unit
}

/** Fields every synced record has. */
export interface SyncedRecord {
  id: string
  client_updated_at: string
  deleted: boolean
  /** Set by the server, so it is missing until the record has been synced. */
  updated?: string
}

export interface User {
  id: string
  name: string
  email: string
  role: Role
}

export interface UserSettings extends SyncedRecord {
  user: string
  target_kcal: number
  /** Grams; 0 = not set. */
  sugar_limit: number
  /** Grams; 0 = not set. */
  fibre_goal: number
  exercise_enabled: boolean
  meal_grouping: boolean
  calendar_tolerance_pct: number
}

/** Business term: Food. */
export interface FoodItem extends SyncedRecord, NutrientBasis {
  name: string
  barcode: string
  is_estimate: boolean
  is_shared: boolean
  origin: FoodOrigin
  /** Set by the server, so it is missing until the record has been synced. */
  created?: string
  /** Empty when the account no longer exists. */
  created_by: string
  /** Empty when the account no longer exists. */
  updated_by: string
}

export interface Recipe extends SyncedRecord {
  owner: string
  name: string
  /** 0 = not set. */
  portions: number
  /** 0 = not set. */
  cooked_weight_g: number
}

export interface RecipeIngredient extends SyncedRecord, Measured {
  recipe: string
  name: string
}

/** Business term: Entry. A snapshot; it never changes when its source does. */
export interface FoodLogEntry extends SyncedRecord, Measured, Record<`total_${Nutrient}`, number> {
  user: string
  /** Local date, YYYY-MM-DD. */
  date: string
  /** Local time, HH:MM. */
  time: string
  /** Empty = Unassigned. */
  meal: Meal | ''
  name: string
  is_estimate: boolean
  source_type: SourceType
  /** Record ID, `off:<barcode>` or `usda:<FDC ID>`; empty for quick add and AI. */
  source_ref: string
}

export interface ExerciseEntry extends SyncedRecord {
  user: string
  /** Local date, YYYY-MM-DD. */
  date: string
  name: string
  kcal: number
}

/** Business term: Weigh-in. */
export interface WeightEntry extends SyncedRecord {
  user: string
  /** Local date, YYYY-MM-DD. */
  date: string
  weight_kg: number
  /** Set on the client; orders several Weigh-ins on one date. */
  created: string
}
