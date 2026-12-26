/// <reference path="../pb_data/types.d.ts" />

// Domain model (E1-1 to E1-6). Entities and enums are described in docs/database_er.md.
//
// PocketBase specifics:
// - `required` on a number means "not 0", so it is only set where 0 is invalid
//   (kcal can be 0, e.g. water). Unset optional numbers are stored as 0.
// - Days and times are plain text. A PocketBase date is a UTC timestamp, which
//   could move an Entry to another Day depending on the time zone.
// - There are no default values; the client sets them (e.g. 5% calendar tolerance).
// - Records are soft deleted by setting `deleted`. Hard deletes are superuser-only
//   (deleteRule = null), because other devices could not learn about them when syncing.

migrate((app) => {
  const usersId = app.findCollectionByNameOrId("users").id

  // --- Field helpers ---

  const name = () => ({ name: "name", type: "text", required: true, max: 200 })
  const bool = (name) => ({ name, type: "bool" })
  const select = (name, values, required = true) => ({ name, type: "select", values, maxSelect: 1, required })
  const relation = (name, collectionId) => ({
    name, type: "relation", collectionId, maxSelect: 1, required: true, cascadeDelete: true,
  })

  // 0 or more; for optional numbers 0 means "not set".
  const number = (name) => ({ name, type: "number", min: 0 })
  const integer = (name) => ({ name, type: "number", min: 0, onlyInt: true })
  // More than 0.
  const positive = (field) => Object.assign(field, { required: true })

  const day = () => ({
    name: "date", type: "text", required: true,
    pattern: "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])$", // YYYY-MM-DD
  })
  const time = () => ({
    name: "time", type: "text", required: true,
    pattern: "^([01]\\d|2[0-3]):[0-5]\\d$", // HH:MM, 24-hour
  })

  // The fixed nutrient set (E1-1).
  const nutrients = (prefix = "") => [
    integer(prefix + "kcal"),
    ...["protein", "carbs", "fat", "sugar", "fibre"].map((n) => number(prefix + n)),
  ]

  const basis = () => select("basis", ["per_100g", "per_item"])
  const amount = () => [
    positive(number("amount")),
    select("unit", ["g", "serving", "item", "portion"]),
  ]

  // On every collection, so sync (E0-6) doesn't need to change the tables later.
  const syncFields = () => [
    { name: "client_updated_at", type: "date", required: true },
    bool("deleted"),
    { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
  ]

  // --- API rules ---

  const signedIn = '@request.auth.id != ""'

  // Private data: only `owner` can read or write a record, and can't give it away.
  const privateRules = (owner, link = owner) => {
    const isOwner = `${signedIn} && ${owner} = @request.auth.id`
    return {
      listRule: isOwner,
      viewRule: isOwner,
      createRule: isOwner,
      updateRule: `${isOwner} && @request.body.${link}:changed = false`,
      deleteRule: null,
    }
  }

  const create = (config) => {
    const collection = new Collection(Object.assign({ type: "base" }, config))
    app.save(collection)
    return collection
  }

  // --- Collections ---

  create({
    name: "user_settings",
    ...privateRules("user"),
    fields: [
      relation("user", usersId),
      positive(integer("target_kcal")),
      number("sugar_limit"),
      number("fibre_goal"),
      bool("exercise_enabled"),
      bool("meal_grouping"),
      integer("calendar_tolerance_pct"),
      ...syncFields(),
    ],
    indexes: ["CREATE UNIQUE INDEX idx_user_settings_user ON user_settings (user)"],
  })

  // Shared foods can be read and edited by everyone, private ones only by their
  // creator. Deleting (or restoring) and sharing are limited to the creator and admins.
  const visibleFood = `${signedIn} && (is_shared = true || created_by = @request.auth.id)`
  create({
    name: "food_items",
    listRule: visibleFood,
    viewRule: visibleFood,
    createRule: `${signedIn} && created_by = @request.auth.id && updated_by = @request.auth.id`,
    updateRule: `${visibleFood}` +
      " && @request.body.created_by:changed = false" +
      " && @request.body.updated_by = @request.auth.id" +
      " && ((@request.body.deleted:changed = false && @request.body.is_shared:changed = false)" +
      ' || created_by = @request.auth.id || @request.auth.role = "admin")',
    deleteRule: null,
    fields: [
      name(),
      basis(),
      ...nutrients(),
      number("serving_size"),
      { name: "barcode", type: "text", max: 64 },
      bool("is_estimate"),
      bool("is_shared"),
      select("origin", ["manual_entry", "open_food_facts", "usda", "ai_estimate", "quick_add"]),
      { name: "created", type: "autodate", onCreate: true },
      // Not required and no cascade: shared foods outlive their creator's account.
      { name: "created_by", type: "relation", collectionId: usersId, maxSelect: 1 },
      { name: "updated_by", type: "relation", collectionId: usersId, maxSelect: 1 },
      ...syncFields(),
    ],
    indexes: [
      "CREATE INDEX idx_food_items_created_by ON food_items (created_by)",
      "CREATE INDEX idx_food_items_barcode ON food_items (barcode) WHERE barcode != ''",
    ],
  })

  const recipes = create({
    name: "recipes",
    ...privateRules("owner"),
    fields: [
      relation("owner", usersId),
      name(),
      integer("portions"),
      number("cooked_weight_g"),
      ...syncFields(),
    ],
    indexes: ["CREATE INDEX idx_recipes_owner ON recipes (owner)"],
  })

  create({
    name: "recipe_ingredients",
    ...privateRules("recipe.owner", "recipe"),
    fields: [
      relation("recipe", recipes.id),
      name(),
      ...amount(),
      basis(),
      number("serving_size"),
      ...nutrients(),
      ...syncFields(),
    ],
    indexes: ["CREATE INDEX idx_recipe_ingredients_recipe ON recipe_ingredients (recipe)"],
  })

  create({
    name: "food_log_entries",
    ...privateRules("user"),
    fields: [
      relation("user", usersId),
      day(),
      time(),
      select("meal", ["breakfast", "lunch", "dinner", "snacks"], false), // empty = Unassigned
      name(),
      ...amount(),
      basis(),
      number("serving_size"),
      ...nutrients(),
      ...nutrients("total_"),
      bool("is_estimate"),
      select("source_type", ["food_item", "recipe", "database", "quick_add", "ai"]),
      { name: "source_ref", type: "text", max: 100 },
      ...syncFields(),
    ],
    indexes: ["CREATE INDEX idx_food_log_entries_user_date ON food_log_entries (user, date)"],
  })

  create({
    name: "exercise_entries",
    ...privateRules("user"),
    fields: [
      relation("user", usersId),
      day(),
      name(),
      integer("kcal"),
      ...syncFields(),
    ],
    indexes: ["CREATE INDEX idx_exercise_entries_user_date ON exercise_entries (user, date)"],
  })

  create({
    name: "weight_entries",
    ...privateRules("user"),
    fields: [
      relation("user", usersId),
      day(),
      positive(number("weight_kg")),
      // Set by the client, so the order of offline Weigh-ins on one date is kept.
      { name: "created", type: "date", required: true },
      ...syncFields(),
    ],
    indexes: ["CREATE INDEX idx_weight_entries_user_date ON weight_entries (user, date)"],
  })
}, (app) => {
  const names = [
    "weight_entries",
    "exercise_entries",
    "food_log_entries",
    "recipe_ingredients",
    "recipes",
    "food_items",
    "user_settings",
  ]
  names.forEach((name) => app.delete(app.findCollectionByNameOrId(name)))
})
