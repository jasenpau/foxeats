import { NUTRIENTS } from '@/lib/models'
import type { FoodLogEntry, Measured, Nutrient, NutrientBasis, Nutrients, Recipe, RecipeIngredient, Unit } from '@/lib/models'

/** Whole kcal, and grams to 2 decimals (which also hides floating point noise). */
function round(nutrient: Nutrient, value: number): number {
  return nutrient === 'kcal' ? Math.round(value) : Math.round(value * 100) / 100
}

function mapNutrients(getValue: (nutrient: Nutrient) => number): Nutrients {
  return Object.fromEntries(NUTRIENTS.map((n) => [n, round(n, getValue(n))])) as Nutrients
}

/** Units an item can be logged in. Recipes are measured in portions, everything else in servings or items. */
export function availableUnits({ basis, serving_size }: Pick<NutrientBasis, 'basis' | 'serving_size'>, isRecipe = false): Unit[] {
  if (basis === 'per_item') return [isRecipe ? 'portion' : 'item']
  if (serving_size > 0) return ['g', isRecipe ? 'portion' : 'serving']
  return ['g']
}

/** What to multiply the basis values by. Throws when the unit can't be used with the basis. */
function basisFactor({ basis, unit, amount, serving_size }: Measured): number {
  if (basis === 'per_item' && (unit === 'item' || unit === 'portion')) return amount
  if (basis === 'per_100g' && unit === 'g') return amount / 100
  if (basis === 'per_100g' && (unit === 'serving' || unit === 'portion') && serving_size > 0) {
    return (amount * serving_size) / 100
  }
  throw new Error(`Unit "${unit}" can't be used with basis "${basis}" and serving size ${serving_size}`)
}

/** Nutrients in the given amount. */
export function totalNutrients(item: Measured): Nutrients {
  const factor = basisFactor(item)
  return mapNutrients((n) => item[n] * factor)
}

/** The `total_*` fields of an Entry. */
export function entryTotals(item: Measured): Pick<FoodLogEntry, `total_${Nutrient}`> {
  const totals = totalNutrients(item)
  return {
    total_kcal: totals.kcal,
    total_protein: totals.protein,
    total_carbs: totals.carbs,
    total_fat: totals.fat,
    total_sugar: totals.sugar,
    total_fibre: totals.fibre,
  }
}

/**
 * The values an Entry copies when a Recipe is logged: per 100 g when the cooked
 * weight is known, otherwise per portion (the whole Recipe if portions isn't set).
 */
export function recipeBasis(
  { portions, cooked_weight_g }: Pick<Recipe, 'portions' | 'cooked_weight_g'>,
  ingredients: (Measured & Pick<RecipeIngredient, 'deleted'>)[],
): NutrientBasis {
  const parts = ingredients.filter((i) => !i.deleted).map((item) => ({ item, factor: basisFactor(item) }))
  // Rounded only once, at the end.
  const sum = (n: Nutrient) => parts.reduce((total, { item, factor }) => total + item[n] * factor, 0)

  if (cooked_weight_g > 0) {
    return {
      basis: 'per_100g',
      serving_size: portions > 0 ? cooked_weight_g / portions : 0,
      ...mapNutrients((n) => (sum(n) / cooked_weight_g) * 100),
    }
  }
  return {
    basis: 'per_item',
    serving_size: 0,
    ...mapNutrients((n) => sum(n) / (portions > 0 ? portions : 1)),
  }
}
