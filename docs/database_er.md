# Entity diagram description
This outlines all the entities in the project, describe how they are used and how they related. Refer to this file when making an ER diagram.

## Conventions

**Sync fields.** Every entity except User also has these fields. They are not repeated in the lists below.
- id (PocketBase ID, 15 characters `[a-z0-9]`, generated on the client so records created offline keep their ID)
- client_updated_at (DateTime, set by the client on every change)
- deleted (boolean, default false; soft delete, so deletions can sync)
- updated (DateTime, set by the server; used to pull changes since the last sync)

**Missing numbers.** PocketBase number fields cannot be null, so an optional number that isn't set is stored as 0. For the sugar limit, fibre goal, serving size, portions and cooked weight, 0 means "not set". A missing nutrient is stored as 0 and counts as 0 in totals.

**Basis and amount.** Nutrient values are stored per basis (per 100 g or per item). Totals are the basis values multiplied by a factor:

| Basis | Unit | Factor |
|---|---|---|
| per_100g | g | amount / 100 |
| per_100g | serving, portion | amount × serving size / 100 |
| per_item | item, portion | amount |

Serving size is always in grams and is only used with `per_100g`. Without a serving size, `serving` and `portion` are not available for `per_100g`.

**Dates and times.** `Date` is stored as text `YYYY-MM-DD` and `Time` as text `HH:MM`, both in the user's local time. PocketBase dates are UTC timestamps, which could move an Entry to another Day.

**Defaults.** PocketBase has no default values, so the client sets them.

**Access.** Enforced by the collections' API rules:
- Food Items: shared ones can be read and edited by everyone, private ones only by their creator. Only the creator or an admin can delete or restore one. The creator can share a private one, but a shared one can't be made private again. Every edit must set `updated_by` to the editor.
- All other records can only be read and changed by the user they belong to, admins included.
- An update must have a `client_updated_at` equal to or later than the stored one, so the latest edit wins.
- Hard deletes are superuser-only. The app deletes by setting `deleted`.

## Entities

### User
Stores information about a particular user of the system.
Fields:
- id (Pocketbase ID)
- name (varchar)
- email (varchar)
- role (enum; users must not be able to change it themselves)
- verified (boolean)
- created (DateTime)
- updated (DateTime)

### User Settings
User settings for their preferences and personal application configuration. One per user, with the same ID as the user.
- user (FK User, unique)
- target kcal (int)
- daily sugar limit (float, optional)
- daily fibre goal (float, optional)
- exercise enabled (boolean)
- meal grouping (boolean)
- calendar tolerance pct (int, default 5)

### Food Item
Saved food, measured per 100 g or per item.
- name (varchar)
- basis (enum)
- kcal (int)
- protein (float, optional)
- carbs (float, optional)
- fat (float, optional)
- sugar (float, optional)
- fibre (float, optional)
- serving size (float, optional, grams)
- barcode (varchar, optional)
- is_estimate (bool)
- is_shared (bool)
- origin (enum)
- created (DateTime)
- created_by (FK User, nullable)
- updated_by (FK User, nullable)

### Recipe
Collection of items that make up a meal. Always private.
- owner (FK User)
- name (varchar)
- portions (int, optional)
- cooked_weight_g (float, optional)

### Recipe ingredient
Ingredient of a recipe. Values are copied when added, no link to the source food. Uses the same amount, unit and basis model as Food Log Entry; totals are computed, not stored. An inline quick add is stored as 1 item, `per_item`.
- recipe (FK Recipe)
- name (varchar)
- amount (float)
- unit (enum)
- basis (enum, copied from the source)
- serving size (float, optional, grams, copied from the source)
- kcal (int, per basis)
- protein (float, optional, per basis)
- carbs (float, optional, per basis)
- fat (float, optional, per basis)
- sugar (float, optional, per basis)
- fibre (float, optional, per basis)

### Food Log Entry
One logged item on a day. Values are a snapshot, later food edits don't change it.

Basis by source:
- Food or database result: copied from the source.
- Recipe with a cooked weight: `per_100g`, from the recipe total and cooked weight. If portions are also set, serving size = cooked weight / portions, so it can be logged in g or by portion.
- Recipe without a cooked weight: `per_item`, where one item is one portion (the whole recipe if portions is not set).
- Quick add and AI estimate: `per_item`, amount 1.

Fields:
- user (FK User)
- date (Date)
- time (Time)
- meal (enum, optional)
- name (varchar)
- amount (float)
- unit (enum)
- basis (enum, see above)
- serving size (float, optional, grams, see above)
- kcal (int, per basis)
- protein (float, optional, per basis)
- carbs (float, optional, per basis)
- fat (float, optional, per basis)
- sugar (float, optional, per basis)
- fibre (float, optional, per basis)
- total_kcal (int, computed from amount, unit and basis values)
- total_protein (float, optional)
- total_carbs (float, optional)
- total_fat (float, optional)
- total_sugar (float, optional)
- total_fibre (float, optional)
- is_estimate (bool)
- source_type (enum)
- source_ref (varchar, optional; not an FK, the source may be deleted). Format depends on source_type:
  - `food_item`, `recipe`: the record ID
  - `database`: `off:<barcode>` or `usda:<FDC ID>`
  - `quick_add`, `ai`: empty

### Exercise Entry
Calories burned on a day.
- user (FK User)
- date (Date)
- name (varchar)
- kcal (int)

### Weight Entry
Weigh-in. Several per day are allowed. Current weight is the entry with the latest date, then the latest `created`.
- user (FK User)
- date (Date)
- weight_kg (float, kilograms)
- created (DateTime, set on the client)

## Relationships
FK is marked on the "many" side.

- User 1 — 1 User Settings (`User Settings.user`)
- User 1 — 0..N Food Item as creator (`Food Item.created_by`)
- User 1 — 0..N Food Item as last editor (`Food Item.updated_by`)
- User 1 — 0..N Recipe (`Recipe.owner`)
- Recipe 1 — 1..N Recipe ingredient (`Recipe ingredient.recipe`)
- User 1 — 0..N Food Log Entry (`Food Log Entry.user`)
- User 1 — 0..N Exercise Entry (`Exercise Entry.user`)
- User 1 — 0..N Weight Entry (`Weight Entry.user`)

**Deletion**
- Deleting a Recipe soft-deletes the recipe and its ingredients.
- Deleting a User removes the user and all their data, including their private Food Items. Shared Food Items are kept, with `created_by`/`updated_by` set to null. PocketBase's cascade delete can't tell private from shared, so private Food Items are deleted by a hook (`pocketbase/pb_hooks/users.pb.js`).

No FK: Food Log Entry `source_ref` identifies a Food Item, Recipe or external database result as plain text, since the source may be deleted or was never saved. Recipe ingredient has no link to a Food Item.

## Enums

### Role
Determines privilege levels for users.
- User
- Admin

### Basis
Item value calculation basis
- per_100g
- per_item

### Food item origin
Item information source
- manual_entry
- open_food_facts (saved from an Open Food Facts result, including corrected ones)
- usda (saved from a USDA result)
- ai_estimate
- quick_add

### Meal
Meal a log entry belongs to. Empty means unassigned.
- breakfast
- lunch
- dinner
- snacks

### Unit
Unit of a log entry or recipe ingredient amount
- g
- serving
- item
- portion

### Source type
Where a log entry came from
- food_item
- recipe
- database
- quick_add
- ai
