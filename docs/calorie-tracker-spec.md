# Calorie Tracker: Product Spec

**What it is:** a personal calorie log, built as a PWA for mobile and desktop, for the owner and a few friends. Logging should be fast and the UI calm. English UI, metric units only.

## 1. Glossary (business terms)

| Term | Meaning |
|---|---|
| **Day** | One date's Entries, Exercise and Remaining |
| **Entry** | One logged thing eaten on a Day |
| **Meal** | Only Breakfast / Lunch / Dinner / Snacks |
| **Grouped Entries** | The display of Entries under their Meals (grouping on). A view, not a model |
| **Unassigned** | A section that appears only when a Day has Entries with no Meal. You can't add to it |
| **Food** | A saved item, measured per 100 g or per item |
| **Shared food** | A Food visible to and editable by all users |
| **Database result** | An Open Food Facts/USDA hit. Not saved unless you save it |
| **Recipe** | A private set of copied ingredient values, logged by portion or cooked weight |
| **Quick add** | An Entry made from just a name and kcal |
| **Estimate** | An Entry produced by the AI conversation (kcal only, with an Estimate icon) |
| **Recents** | Previously logged items, computed from Entries |
| **Exercise** | A name plus kcal burned on a Day |
| **Weigh-in** | A date plus kg |
| **Target** | The daily kcal goal, plus an optional sugar limit and fibre goal |
| **Remaining** | Target − eaten + Exercise (when Exercise is enabled) |

## 2. Data model (conceptual)

- **User**: name, credentials, role (admin/user). Created by script; long-lived login.
- **UserSettings**: target kcal (required), sugar limit, fibre goal, exercise_enabled (default off), meal_grouping (default on), calendar_tolerance_pct (default 5).
- **FoodItem**:
  - name, basis (`per_100g` | `per_item`), kcal
  - optional: protein, carbs, fat, sugar, fibre, serving size (g), barcode
  - is_estimate, is_shared, origin tag
  - created_by/at, updated_by/at
- **Recipe**: owner, name, portions (optional), cooked_weight_g (optional). Always private.
- **RecipeIngredient**: recipe, name, amount + unit, copied basis, serving size and nutrient values (per 100 g or per item). No reference to the source.
- **FoodLogEntry**:
  - user, date, time, meal (nullable), name
  - amount + unit (g / serving / item / portion)
  - snapshot of the source's basis, serving size and nutrient values (per 100 g or per item) **and** computed totals
  - a Recipe with a cooked weight is snapshotted per 100 g, otherwise per portion
  - is_estimate, source_type (`food_item` | `recipe` | `database` | `quick_add` | `ai`), source_ref (optional; record ID, or the Open Food Facts/USDA ID for database results)
- **ExerciseEntry**: user, date, name, kcal
- **WeightEntry**: user, date, weight in kg, created_at. Several per date are allowed; the last one created counts as the latest.
- **Nutrients**: fixed at kcal, protein, carbs, fat, sugar, fibre. Anything else from databases is ignored.
- **Sync**: every record except User has a client-generated ID, a client-set change time and a soft-delete flag.
- **Field-level detail** is in `database_er.md`.
- **Snapshots**: logged Entries and Recipe ingredients never change when a Food changes.

## 3. Navigation and global behaviour

- Main navigation: **Today · History · Library**. A bar at the bottom on phones, part of the top bar on desktop.
- An account icon in the top corner opens Settings and Logout.
- First login opens Settings, and the Target must be set before leaving.
- **Settings:** target kcal, sugar limit (optional), fibre goal (optional), Exercise enabled, Meal grouping, calendar tolerance %, current weight.
- The theme follows the system setting.
- Desktop gets keyboard shortcuts; defining them is deferred.
- **Sync:** changes are saved on the device first and synced when possible. If the same record was changed on two devices, the latest edit wins.
- **Offline:** everything that doesn't need the network works. Database search, scanning lookups and the AI show as unavailable when offline.

## 4. Today

**Top of the screen:**
- ‹ date › arrows, plus a tap-to-open date picker. Any Day can be edited.
- **Remaining** as one big number.
- A thin protein/carbs/fat bar.
- Small sugar and fibre bars, shown only when those targets are set.

**Sections** (each header shows its name, a kcal subtotal and a "+"; nothing floats, nothing is sticky):
- **Grouped mode:** Breakfast / Lunch / Dinner / Snacks headers. Unassigned appears only when needed, with no "+".
- **Flat mode:** a single header, with Entries sorted by time. Entries added in this mode have no Meal.
- **Exercise:** a section at the bottom, only when Exercise is enabled, following the same pattern.

**Entries:**
- A row shows the name, amount, kcal, and the Estimate icon when it applies.
- An empty Day shows just the empty sections, with no hint text.
- **Delete:** swipe (mobile) or a button (desktop), followed by an Undo toast.
- **Edit:** every field (name, amount, nutrient values, Meal, time, date).
- **Bulk actions:** select by long-press (mobile) or hover checkbox (desktop), then Save as Recipe, Delete, Move to Meal or Change Date.

## 5. The add flow (opened from a section "+")

**Search box:**
- A Scan button inside it (mobile only).
- Ranking: Recents and Recipes, then Foods, then Open Food Facts, then USDA.
- Each result line: name · source tag · kcal/100 g.
- The bottom of the list always offers **Quick add "…"** and **Estimate with AI**.

**Amount screen:**
- A unit toggle (g / serving / item / portion).
- An empty number field with a tappable "Last time: X" hint (it's a suggestion, never filled in automatically).
- A live kcal preview.
- Collapsed macros, collapsed Meal and time fields (default time: the current time of day, on the selected date).
- A Log button.

**Other paths:**
- **Recents re-add:** uses the Food's current values. If the Food was deleted, the last snapshot is used.
- **Quick add:** name and kcal, with an optional "Save as food" checkbox (per item, private).
- **Estimate:** a text prompt.
  - The AI may ask a clarifying question if the prompt is vague; otherwise it gives an estimate with its reasoning.
  - You refine with more prompts, then accept, which creates one Entry with kcal only and the Estimate icon.
  - The conversation is discarded.
  - Optionally save the result as a Food (per item, private, flagged as an estimate).
- **Scanning:**
  - Your or a Shared Food match goes to the amount screen.
  - An Open Food Facts match also goes to the amount screen. If you correct its values, you're offered "Save as shared food with this barcode".
  - No match offers "Create food" with the barcode filled in.

## 6. Foods and Recipes (Library)

**Library tabs:**
- **Foods**, with a filter: All / Created by me / Shared.
- **Recipes.**
- Each tab has its own "+".

**Foods:**
- The basic form is name plus kcal per 100 g (or per item). Macros, sugar, fibre, serving size and barcode sit in an expandable section.
- Sharing is on by default for per-100 g Foods and off for per-item ones. A Shared food can't be made private again, only deleted.
- Anyone can edit a Shared food. Small text shows who created it, who last edited it, and when.
- The creator and the admin can delete a Food.

**Recipes:**
- Ingredients can be anything searchable, plus an inline quick add.
- Ingredient values are copied when added.
- A recipe can have portions, a cooked weight, or both. It's logged by portion, or in grams when a cooked weight is set.
- Editing a Recipe never changes past Entries.
- Creating a Recipe from selected Entries leaves those Entries untouched.

## 7. History

- **Calendar**, colour-coded by Day:
  - Green: at or under Target × (1 + tolerance)
  - Red: over that
  - Grey: nothing logged

  When Exercise is enabled, it counts toward the Target. Tapping a date opens that Day.
- A daily kcal bar chart with the Target line.
- A weight trend line.
- The 7-day average kcal.
- A small "+" to add a Weigh-in. The Settings "current weight" field shows the latest Weigh-in, and saving it adds a Weigh-in for today.
