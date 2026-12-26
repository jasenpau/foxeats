/// <reference path="../pb_data/types.d.ts" />

// Rules that sync (E0-6) relies on.

const COLLECTIONS = [
  "user_settings",
  "food_items",
  "recipes",
  "recipe_ingredients",
  "food_log_entries",
  "exercise_entries",
  "weight_entries",
]

migrate((app) => {
  // Appended to update rules. The latest edit wins: a device that was offline can't
  // overwrite a newer change. Equal is allowed, so a push can safely be repeated.
  // Timestamps are compared as text, so clients must send PocketBase's own format.
  const LATEST_WINS = " && @request.body.client_updated_at >= client_updated_at"
  // Other devices could no longer read a food that was made private, so they would
  // never learn that they have to remove it.
  const STAYS_SHARED = " && (is_shared = false || @request.body.is_shared:changed = false)"
  // One record per user, even when two devices create it at the same time.
  const ID_IS_USER = " && id = user"

  COLLECTIONS.forEach((name) => {
    const collection = app.findCollectionByNameOrId(name)
    collection.updateRule += LATEST_WINS
    if (name === "food_items") collection.updateRule += STAYS_SHARED
    if (name === "user_settings") collection.createRule += ID_IS_USER
    app.save(collection)
  })
}, (app) => {
  const LATEST_WINS = " && @request.body.client_updated_at >= client_updated_at"
  const STAYS_SHARED = " && (is_shared = false || @request.body.is_shared:changed = false)"
  const ID_IS_USER = " && id = user"

  COLLECTIONS.forEach((name) => {
    const collection = app.findCollectionByNameOrId(name)
    collection.updateRule = collection.updateRule.replace(STAYS_SHARED, "").replace(LATEST_WINS, "")
    collection.createRule = collection.createRule.replace(ID_IS_USER, "")
    app.save(collection)
  })
})
