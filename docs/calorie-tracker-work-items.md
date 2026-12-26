# Calorie Tracker: Work Items

Source: `calorie-tracker-spec.md` and the design Q&A. Terms in **bold** follow the spec glossary.
Each work item is one atomic feature. "Depends on" lists items that must exist first.

## Progress tracking

This file is also the project's progress tracker. Every work item has a **Status** line:

- **Not started**: no work done yet.
- **In progress**: work has started (e.g. on a feature branch) but is not merged into `main`.
- **Done**: merged into `main`.
- **Deferred**: intentionally postponed; the reason is given in brackets.

When an item's status changes, update its Status line and its epic's row in the table below (Status and Done count).

## Epics

| Epic | Name | Status | Done |
|---|---|---|---|
| E0 | Project setup | Done | 9/9 |
| E1 | Domain model | Done | 6/6 |
| E2 | Accounts and session | In progress | 0/4 |
| E3 | App shell and navigation | In progress | 0/6 |
| E4 | Settings | In progress | 0/7 |
| E5 | Today (Day view) | In progress | 0/10 |
| E6 | Entry management | Not started | 0/6 |
| E7 | Add flow: search and logging | In progress | 0/9 |
| E8 | Barcode scanning | Not started | 0/4 |
| E9 | AI Estimate | Deferred | 0/5 |
| E10 | Foods (Library) | Not started | 0/6 |
| E11 | Recipes | Not started | 0/5 |
| E12 | Exercise | Not started | 0/1 |
| E13 | Weight | Not started | 0/1 |
| E14 | History | Not started | 0/6 |

---

## E0: Project setup

Basic tooling only. Set up each piece of the tech stack in CLAUDE.md so later epics have something to build on.

### E0-1: Vite + React + TypeScript app
- **Status:** Done
- **What:** the Vite + React + TypeScript app scaffold, with the `@/` import alias for `src/`.

### E0-2: Local PocketBase for development
- **Status:** Done
- **What:** PocketBase running locally, connected to the frontend, with a baseline settings migration.
- **Includes:**
  - `scripts/fetch-pocketbase.sh` downloads the version pinned in `pocketbase/VERSION`; the binary and `pb_data/` are gitignored.
  - Vite dev proxy for `/api` and `/_/`, so dev is same-origin like production; shared SDK client in `src/lib/pocketbase.ts`.
  - npm scripts: `dev` (Vite + PocketBase), `pb:fetch`, `pb:migrate`, `pb:migrate:down`, `pb`.
  - Baseline migration: app name, short log retention at WARN level, no public signup on `users`.

### E0-3: Tailwind CSS and shadcn/ui
- **Status:** Done
- **What:** set up Tailwind CSS and shadcn/ui as the styling and component base for every screen.
- **Steps:**
  - Tailwind v4 via the `@tailwindcss/vite` plugin (no `tailwind.config` or PostCSS setup).
  - `shadcn init`: creates `components.json`, `src/lib/utils.ts` (`cn()` helper) and the theme CSS variables in `src/index.css`, using the existing `@/` alias.
  - Remove the Vite scaffold's demo styles and content (`App.css`, demo `App.tsx`, logo assets).
  - Dark mode follows the system (`prefers-color-scheme`) with no JavaScript, so there is no light flash on load (E3-4: no in-app theme switch).
  - Add one component (e.g. Button) to confirm `npx shadcn add` places components in `src/components/ui/`.
- **Decided:** shadcn preset `b1vv6LA2KW` (base-sera style, neutral base colour, amber primary, Noto Sans / Raleway fonts).
- **Note:** the project is on Vite 8 and TypeScript 7, newer than most shadcn docs assume; check that the CLI handles them.

### E0-4: PWA manifest and service worker
- **Status:** Done
- **What:** set up `vite-plugin-pwa` (Workbox) for the web app manifest and service worker, so the app is installable and loads offline.
- **Note:** the service worker must not cache `/api/*` (PocketBase API) and its navigation fallback must exclude `/api/` and `/_/` (PocketBase admin UI). Otherwise it serves stale API data and breaks the admin UI.

### E0-5: Dexie local store
- **Status:** Done
- **What:** set up Dexie.js (IndexedDB) as the local offline store, with `dexie-react-hooks` (`useLiveQuery`) for reading it from React.
- **Rules:** tooling only; the tables follow the domain model (E1) and sync design (E0-6).

### E0-6: Dexie and PocketBase sync
- **Status:** Done
- **What:** sync between the local Dexie store and PocketBase, so the app works offline and changes reach the server when the connection returns.
- **How it works** (`src/lib/sync.ts`):
  - Screens read from Dexie (`currentDb()` with `useLiveQuery`) and change data only through `src/lib/records.ts`, which writes the record and an outbox item together.
  - A sync pulls everything changed on the server since the last pull, then pushes the outbox. Whole records are sent.
  - It runs about a second after a local change, on app start, login, focus and reconnect. There is no realtime connection.
- **Rules:**
  - The latest edit wins per record, by `client_updated_at`. The API rules enforce it, so a device that was offline can't overwrite a newer change.
  - Record IDs are generated on the client. The `user_settings` record uses the user's ID, so there is only ever one.
  - Deletes are soft (`deleted`), so they sync like any other change.
  - A Shared food can't be made private again, because other devices could no longer read it and would never learn to remove it.
  - Each account has its own local database on a device. Logging out keeps unsynced changes until that account logs in again.
  - A record the server refuses stays in the outbox and is retried; it doesn't block others.
- **Notes:**
  - "Latest" depends on device clocks, so a device with a wrong clock can win or lose a conflict it shouldn't.
  - Pulls rely on the server clock moving forward. The Pi may have no battery-backed clock, so its PocketBase service must start only after the time is synced (`After=time-sync.target`, with a service that waits for it).
  - Records hard-deleted in the PocketBase dashboard are not removed from devices. Set `deleted` instead.
- **Depends on:** E0-2, E0-5. Required by E3-5.

### E0-7: Users collection auth configuration
- **Status:** Done
- **What:** lock down PocketBase's `users` auth collection through a migration, so dev and the Pi behave the same.
- **Rules:**
  - Email + password only; OAuth2, OTP and MFA are off.
  - Auth token lifetime is 90 days (long-lived login). Each refresh issues a new token.
  - No public signup (E0-2). Users cannot change their password or email through the API; the owner's script does (E2-1). Other fields (e.g. name) stay editable by the user.
- **Depends on:** E0-2.

### E0-8: Client auth state and gate
- **Status:** Done
- **What:** `src/lib/auth.ts` wraps the PocketBase auth store for React, and `AuthGate` is a layout route that lets signed-in users through and redirects everyone else to `/login`.
- **Rules:**
  - The login (token and user record) persists in localStorage, so the app starts signed in, including offline.
  - On app start and when the network returns, the token is refreshed. Offline or an unreachable server never logs the user out; only a server rejection (401/403/404) does.
  - Exposes `useUser()`, `login()`, `logout()`, `refreshAuth()`.
  - After login, the user returns to the page they were headed to (default `/`); a signed-in user visiting `/login` is sent there too.
  - The login screen itself is E2-2.
- **Depends on:** E0-2, E0-7. Used by E2-2, E2-3.

### E0-9: Client-side routing
- **Status:** Done
- **What:** React Router (library mode, `BrowserRouter`) so each screen has its own URL. Pages live in `src/pages/<name>/`.
- **Rules:**
  - Routes are declared in `App.tsx`. `/login` is public; every other route sits inside the `AuthGate` layout route (E0-8).
  - Unknown paths redirect to `/`.
  - No route may start with `/api/` or `/_/` (PocketBase); the service worker's navigation fallback already excludes them (E0-4).
- **Note:** the production server (PocketBase serving the build, behind Nginx) must fall back to `index.html` for unknown paths so deep links and reloads work.
- **Depends on:** E0-1, E0-8. Used by E3-2.

---

## E1: Domain model

Conceptual entities as defined in the spec. Business terms (UI) and data models are kept separate; the mapping is noted on each item.

Field types, enums, relationships and sync fields are defined in `database_er.md`. Every model except User includes the sync fields.

### E1-1: Fixed nutrient set
- **Status:** Done
- **What:** every place that stores nutrient values uses exactly six: kcal, protein, carbs, fat, sugar, fibre.
- **Rules:**
  - Any other nutrient coming from external databases is ignored completely.
  - Only kcal is required; the other five are optional and may be missing. Missing values are stored as 0 (PocketBase numbers can't be null).
  - All values are metric. Imperial units are converted only when importing from databases.

### E1-2: User and UserSettings models
- **Status:** Done
- **What:** a **User** with name, credentials and role (`admin` | `user`), and one **UserSettings** per User.
- **UserSettings fields:**
  - target kcal (required)
  - sugar limit (optional)
  - fibre goal (optional)
  - exercise_enabled
  - meal_grouping
  - calendar_tolerance_pct (default 5)
- **Rules:** users must not be able to change their own role. The `users` update rule blocks it. Accounts can't be deleted through the API either, only by a superuser.
- **Depends on:** none.

### E1-3: FoodItem model
- **Status:** Done
- **What:** backs the business term **Food**.
- **Fields:**
  - name, basis (`per_100g` | `per_item`), kcal
  - optional: protein, carbs, fat, sugar, fibre, serving size (g), barcode
  - is_estimate, is_shared
  - origin tag (`manual_entry` | `open_food_facts` | `usda` | `ai_estimate` | `quick_add`); the origin is metadata, not a separate type
  - created_by / created_at, updated_by / updated_at
- **Depends on:** E1-1, E1-2.

### E1-4: Recipe and RecipeIngredient models
- **Status:** Done
- **What:**
  - **Recipe:** owner, name, portions (optional), cooked_weight_g (optional). Always private.
  - **RecipeIngredient:** recipe, name, amount + unit, basis, serving size, kcal plus nutrients per basis.
- **Rules:** ingredient values are **copied** when added and hold **no reference** to the source item.
- **Depends on:** E1-1, E1-2.

### E1-5: FoodLogEntry model
- **Status:** Done
- **What:** backs the business term **Entry**.
- **Fields:**
  - user, date, time, meal (nullable: Breakfast / Lunch / Dinner / Snacks), name
  - amount + unit (g / serving / item / portion)
  - snapshot of the source's basis, serving size and values per basis, **and** totals (kcal plus nutrients)
  - is_estimate
  - source_type (`food_item` | `recipe` | `database` | `quick_add` | `ai`), source_ref (optional)
- **Rules:**
  - An Entry is a snapshot. Editing or deleting a Food or Recipe never changes existing Entries.
  - source_ref powers **Recents** and re-adding. For Database results it is `off:<barcode>` or `usda:<FDC ID>`.
- **Depends on:** E1-1, E1-2.

### E1-6: ExerciseEntry and WeightEntry models
- **Status:** Done
- **What:**
  - **ExerciseEntry:** user, date, name, kcal.
  - **WeightEntry:** user, date, weight_kg, created. Several per date are allowed; the last one created counts as the latest.
- **Depends on:** E1-2.

---

## E2: Accounts and session

### E2-1: User provisioning script
- **Status:** In progress
- **What:** users are created by a database script run by the owner. No signup flow, no admin screen.
- **Includes:** a PocketBase console command, `user`, in `pocketbase/pb_hooks/user_command.pb.js`. The server can stay running.
  - `npm run pb -- user create <email> <name> [--role admin]`
  - `npm run pb -- user update <email> [--email …] [--name …] [--role …] [--reset-password]`
  - `npm run pb -- user list`
  - Passwords are generated and printed once. Changing a password or email logs the user out everywhere.
- **Context:**
  - The script sets the role (`admin` or `user`).
  - Users cannot change their password at this stage.
- **Depends on:** E1-2.

### E2-2: Login screen
- **Status:** In progress
- **What:** a simple login screen with long-lived tokens, so users rarely have to log in again.
- **UX:**
  - The app name (no logo), credentials and a login button only.
  - Wrong credentials and an unreachable server show different messages.
  - No signup and no password reset links.
  - Accounts must never get in the way of logging food.
- **Depends on:** E2-1, E0-8.

### E2-3: Logout
- **Status:** In progress
- **What:** logs the user out.
- **UX:** reached from the account icon in the top corner (E3-3).
- **Depends on:** E2-2, E3-3.

### E2-4: First-login onboarding
- **Status:** In progress
- **What:** the first time a user logs in, they are taken straight to Settings. There is no other onboarding.
- **Rules:** target kcal must be set before leaving Settings. It's the only setting the home screen can't work without. "First time" means no settings record exists after the first pull has finished (`sync_cursors` has a `user_settings` row).
- **Depends on:** E2-2, E4-1.

---

## E3: App shell and navigation

### E3-1: Installable PWA for mobile and desktop
- **Status:** Not started
- **What:** the app works as an installable PWA on both mobile and desktop.
- **Context:**
  - Desktop must be a first-class experience, not an afterthought. Most competitors lack one or charge for it.
  - English UI, metric units only.
  - No ads, promotions, paid features or "what's new" interruptions.

### E3-2: Main navigation
- **Status:** In progress
- **What:** navigation with three views: **Today · History · Library**.
- **UX:** a bar at the bottom on phones; on desktop the links sit in the top bar.
- **Includes:** `AppLayout`, the layout route for all signed-in screens, with placeholder pages for the three views and Settings.
- **Depends on:** E3-1, E0-9.

### E3-3: Account menu
- **Status:** In progress
- **What:** an account icon in the top corner, opening a menu with **Settings** and **Logout**.
- **Depends on:** E3-1.

### E3-4: System theme
- **Status:** Not started
- **What:** light and dark theme that follows the system setting. There is no in-app theme switch.

### E3-5: Offline behaviour
- **Status:** Not started
- **What:** every feature that doesn't need the network works offline.
- **Works offline:** quick add, Recents, own Foods, Recipes, editing, Exercise, Weigh-ins.
- **Rules:**
  - Online-only options (database search, barcode lookup, AI Estimate) are shown as **unavailable** while offline, never failing silently.
  - Offline changes sync when the connection returns.
- **Depends on:** E0-6.

### E3-6: Desktop keyboard shortcuts
- **Status:** Not started
- **What:** keyboard shortcuts on desktop.
- **Context:** which shortcuts to define is out of scope for now and will be decided when this item is worked on.

---

## E4: Settings

### E4-1: Settings screen
- **Status:** In progress
- **What:** the screen that holds all user settings (E4-2 to E4-7).
- **UX:** opened from the account menu (E3-3), and automatically at first login (E2-4). One form with a Save button.
- **Depends on:** E1-2, E3-3.

### E4-2: Daily calorie target
- **Status:** In progress
- **What:** a manually entered daily kcal target. Required.
- **Context:** the user calculates it with external tools; the app has no calculator.
- **Depends on:** E4-1.

### E4-3: Sugar limit and fibre goal
- **Status:** In progress
- **What:** two optional targets: sugar (a limit) and fibre (a goal), in grams.
- **Context:** these are the only nutrient targets. There are no protein/carbs/fat targets.
- **Depends on:** E4-1.

### E4-4: "Exercise enabled" toggle
- **Status:** In progress
- **What:** one toggle, off by default, that controls two things:
  - whether the Exercise section appears on Today (E5-8)
  - whether exercise kcal count toward the Target
- **Rules:** when enabled, exercise **always** counts toward the Target. There is no separate "counts toward target" option.
- **Depends on:** E4-1.

### E4-5: Meal grouping toggle
- **Status:** In progress
- **What:** switches Today between **grouped mode** (Meal sections, the default) and **flat mode** (a single list).
- **Depends on:** E4-1.

### E4-6: Calendar tolerance
- **Status:** In progress
- **What:** a percentage (default 5%) used by the History calendar to decide "within range" (E14-1).
- **Depends on:** E4-1.

### E4-7: Current weight
- **Status:** Not started
- **What:** a current weight field in Settings.
- **Rules:** it shows the latest **Weigh-in**, and saving it creates a Weigh-in for today. It's the same data as History weight, not separate profile data.
- **Depends on:** E4-1, E13-1.

---

## E5: Today (Day view)

### E5-1: Day view and date navigation
- **Status:** In progress
- **What:** the home screen shows one **Day**. ‹ › arrows move between days, and tapping the date opens a date picker. Another Day than today has the address `/?date=YYYY-MM-DD`.
- **Rules:**
  - Any past Day can be viewed and edited, with no confirmation needed.
  - Changes to past Days update History charts and the calendar accordingly.
- **Depends on:** E3-2.

### E5-2: Remaining calories
- **Status:** In progress
- **What:** one big number at the top: **Remaining** = Target − eaten + Exercise (Exercise only when "Exercise enabled" is on).
- **Context:** the home screen deliberately shows nothing else: no feed, tips or charts.
- **Depends on:** E4-2, E5-1.

### E5-3: Macro bar
- **Status:** In progress
- **What:** a thin protein / carbs / fat bar under Remaining, showing the Day's totals.
- **UX:** macros must not get in the way. Keep the bar small. There are no macro targets.
- **Depends on:** E5-1.

### E5-4: Sugar and fibre bars
- **Status:** In progress
- **What:** small sugar and fibre bars on Today, showing the Day's total against the limit or goal.
- **Rules:**
  - Each bar is shown only when its target is set in Settings.
  - There is no "partial data" hint when some Entries lack these values.
- **Depends on:** E4-3, E5-1.

### E5-5: Section header pattern
- **Status:** In progress
- **What:** the shared header used by every section on Today: section name, kcal subtotal and a **"+"** button that opens the add flow.
- **UX:**
  - The "+" sits in the section header. This is the main way to add.
  - There is **no** big Add button, **no** floating action button and **no** sticky headers.
- **Depends on:** E5-1.

### E5-6: Grouped mode sections
- **Status:** In progress
- **What:** in grouped mode, Entries display under four fixed Meal sections: Breakfast / Lunch / Dinner / Snacks (**Grouped Entries**).
- **Rules:**
  - The sections are fixed and cannot be renamed, reordered or added to.
  - A "+" on a section opens the add flow with that Meal preset.
  - An empty Day shows the four empty sections with no hint text.
- **Depends on:** E4-5, E5-5.

### E5-7: Unassigned section
- **Status:** In progress
- **What:** in grouped mode, an **Unassigned** section appears **only** when the Day has Entries with no Meal (e.g. logged while flat mode was on).
- **Rules:**
  - It has no "+", so new Entries can't be created in it.
  - Entries leave Unassigned by changing their Meal (E6-1, E6-5).
- **Depends on:** E5-6.

### E5-8: Flat mode list
- **Status:** In progress
- **What:** in flat mode, a single section with the same header pattern (name, subtotal, "+") lists all Entries sorted by time.
- **Rules:** Entries added in flat mode are stored with **no Meal** (null).
- **Depends on:** E4-5, E5-5.

### E5-9: Exercise section
- **Status:** Not started
- **What:** a section at the bottom of Today, shown only when "Exercise enabled" is on. It uses the same header pattern ("Exercise", kcal total, "+").
- **UX:** lists the Day's Exercise entries. The "+" opens Add exercise (E12-1).
- **Depends on:** E4-4, E5-5.

### E5-10: Entry row
- **Status:** In progress
- **What:** each Entry row shows the name, amount and kcal.
- **UX:** Entries from an AI Estimate show a small **Estimate** icon.
- **Depends on:** E5-6, E5-8.

---

## E6: Entry management

### E6-1: Edit an Entry
- **Status:** Not started
- **What:** tapping an Entry opens its edit screen. **All** fields can be changed: name, amount, nutrient values (kcal plus nutrients, per 100 g or per item), Meal, time and date.
- **Rules:**
  - Changing the date moves the Entry to that Day.
  - Changing the amount recalculates totals from the stored basis values.
  - Editing an Entry never touches the Food or Recipe it came from.
  - The Meal picker lets you move an Entry out of Unassigned or between Meals.
- **Depends on:** E5-10, E1-5.

### E6-2: Delete an Entry with Undo
- **Status:** Not started
- **What:** delete a single Entry, with an **Undo** toast and no confirmation dialog.
- **UX:**
  - Mobile: swipe on the Entry.
  - Desktop: a delete button.
- **Depends on:** E5-10.

### E6-3: Multi-select mode
- **Status:** Not started
- **What:** select several Entries on a Day to apply bulk actions.
- **UX:**
  - Mobile: long-press an Entry to enter selection mode, then tap others to add them.
  - Desktop: a checkbox appears on hover.
  - An action bar shows the bulk actions (E6-4 to E6-6, E11-5).
- **Depends on:** E5-10.

### E6-4: Bulk delete
- **Status:** Not started
- **What:** delete all selected Entries, with an Undo toast.
- **Depends on:** E6-3.

### E6-5: Bulk move to Meal
- **Status:** Not started
- **What:** assign all selected Entries to a chosen Meal.
- **Depends on:** E6-3.

### E6-6: Bulk change date
- **Status:** Not started
- **What:** move all selected Entries to another date.
- **Depends on:** E6-3.

---

## E7: Add flow: search and logging

### E7-1: Open the add flow from a section
- **Status:** In progress
- **What:** a section "+" opens the add flow, at `/add?date=…&meal=…`. Until search exists (E7-2), it shows Quick add (E7-7) directly.
- **Rules:**
  - From a Meal section, that Meal is preset on the new Entry.
  - From the flat-mode header, the Entry gets no Meal.
  - The Entry's date is the Day being viewed. Its time defaults to the current time of day, even for past Days, and can be edited.
- **Depends on:** E5-5.

### E7-2: Unified search box
- **Status:** Not started
- **What:** one search box that searches everything at once: **Recents**, **Recipes**, **Foods** (own and Shared), Open Food Facts and USDA.
- **UX:**
  - You make no choice up front; you just type.
  - The bottom of the results always offers **Quick add "<typed text>"** (E7-7) and **Estimate with AI** (E9-1).
  - Logging speed is the core identity of the app, so common items should take seconds.
- **Depends on:** E7-1.

### E7-3: Search ranking and result line
- **Status:** Not started
- **What:** order and format of search results.
- **Ranking:**
  1. Recents and Recipes (by how often you've used them)
  2. Foods (own and Shared)
  3. Open Food Facts
  4. USDA
- **UX:** each result is one line: name · small source tag (e.g. Recipe / Mine / Shared / OFF / USDA) · kcal/100 g. This lets you spot junk database entries before opening them.
- **Depends on:** E7-2.

### E7-4: Open Food Facts search
- **Status:** Not started
- **What:** search Open Food Facts and return **Database results**.
- **Rules:**
  - Database results are not stored unless the user saves them as a Food.
  - Only the fixed six nutrients are mapped (E1-1). Imperial units are converted to metric.
- **Issue:** Open Food Facts rate-limits search to about 10 requests per minute per IP (product/barcode lookups about 100 per minute). Searching on every keystroke in the unified search box (E7-2) will hit this. Options: query OFF only when the user pauses or submits, or route it through a PocketBase hook with a cache.
- **Depends on:** E7-2.

### E7-5: USDA search
- **Status:** Not started
- **What:** search USDA and return **Database results**, with the same rules as E7-4.
- **Depends on:** E7-2.

### E7-6: Recents
- **Status:** Not started
- **What:** previously logged items, available in search. They are computed from past Entries, not a stored list.
- **Rules:**
  - Re-adding a Recent that came from a Food uses the Food's **current** values.
  - If that Food no longer exists, it uses the snapshot from the last Entry.
- **Depends on:** E7-2, E1-5.

### E7-7: Quick add
- **Status:** In progress
- **What:** log an Entry with only a **name and kcal**.
- **UX:**
  - Reached from the bottom of search results, with the typed text as the name.
  - An optional **"Save as food"** checkbox, off by default, saves it as a Food (per item, private by default, origin = quick add).
- **Depends on:** E7-2.

### E7-8: Amount screen
- **Status:** Not started
- **What:** after picking a Food, Database result, Recipe or Recent, you set how much you ate.
- **UX:**
  - **Unit toggle:** grams / serving (when the item has serving information) / item (per-item Foods) / portion (Recipes).
  - **Number field:** empty and focused. A tappable **"Last time: X"** hint is shown as a suggestion, never filled in automatically.
  - **Live kcal preview.**
  - **Macros section,** collapsed by default.
  - **Meal and time fields,** collapsed.
  - **Log** button.
- **Context:** the user decides per item whether the serving size is accurate. If not, they enter grams.
- **Depends on:** E7-2.

### E7-9: Entry creation from the add flow
- **Status:** Not started
- **What:** logging creates a **FoodLogEntry** snapshot.
- **Rules:**
  - Stores the basis, serving size and values per basis, **and** totals.
  - Sets source_type and source_ref.
  - Sets is_estimate for AI or estimate-flagged Foods.
- **Depends on:** E7-8, E1-5.

---

## E8: Barcode scanning

### E8-1: Scan button in the add flow
- **Status:** Not started
- **What:** a scan button inside the add flow (in the search box) opens the camera to scan a barcode.
- **UX:**
  - Mobile only; hidden on desktop.
  - There is no scan button on the home screen.
- **Depends on:** E7-2.

### E8-2: Barcode lookup
- **Status:** Not started
- **What:** look up a scanned barcode, first among the user's own and Shared Foods (by linked barcode), then in Open Food Facts.
- **UX:** a match opens the amount screen (E7-8).
- **Context:** linked barcodes let users fix bad Open Food Facts entries for products they buy often.
- **Depends on:** E8-1, E10-3, E7-4.

### E8-3: Correct an Open Food Facts result and save it as a Shared food
- **Status:** Not started
- **What:** when an Open Food Facts result's values are corrected, offer **"Save as shared food with this barcode"**.
- **Rules:** the saved Food ranks above Open Food Facts in later scans and searches, so the correction applies to everyone.
- **Depends on:** E8-2.

### E8-4: Barcode not found
- **Status:** Not started
- **What:** when nothing matches, offer to **create a custom Food** with the barcode already filled in.
- **Depends on:** E8-2, E10-3.

---

## E9: AI Estimate

### E9-1: Start an Estimate
- **Status:** Deferred (future work)
- **What:** from the add flow, describe a meal in text and ask the AI for a calorie estimate.
- **UX:** reached via **"Estimate with AI"** at the bottom of search results, with the typed text as the starting prompt.
- **Context:** an estimate is better than nothing for foods you don't know the value of.
- **Depends on:** E7-2.

### E9-2: Estimate result with reasoning
- **Status:** Deferred (future work)
- **What:** the AI returns a kcal estimate together with its reasoning or breakdown, so you can see what to correct.
- **Rules:**
  - kcal only. No macros, since they wouldn't be accurate.
  - If the prompt is too vague, the AI may ask a clarifying question instead of guessing.
- **Depends on:** E9-1.

### E9-3: Refine the estimate
- **Status:** Deferred (future work)
- **What:** reply with refinements (e.g. "the toast was buttered, large portion"), and the AI re-estimates. This can repeat as many times as needed.
- **Depends on:** E9-2.

### E9-4: Accept the estimate
- **Status:** Deferred (future work)
- **What:** accepting creates **one Entry** with kcal only, is_estimate = true, and the **Estimate** icon.
- **Rules:** the conversation is discarded. Only the values stored on the Entry remain.
- **Depends on:** E9-3, E7-9.

### E9-5: Save an estimate as a Food
- **Status:** Deferred (future work)
- **What:** an optional "Save as food" checkbox on accept saves the result as a Food.
- **Rules:** per item, private by default, is_estimate = true (it keeps the Estimate icon wherever it's used), origin = AI.
- **Depends on:** E9-4, E10-3.

---

## E10: Foods (Library)

### E10-1: Library screen with tabs
- **Status:** Not started
- **What:** the Library view has two tabs, **Foods** and **Recipes**.
- **UX:** each tab has its own **"+"** to create a new item.
- **Depends on:** E3-2.

### E10-2: Foods list and filter
- **Status:** Not started
- **What:** a list of Foods visible to the user (their own plus Shared ones).
- **UX:** an optional filter: **All / Created by me / Shared**.
- **Depends on:** E10-1.

### E10-3: Create a Food
- **Status:** Not started
- **What:** create a custom Food (e.g. store items you buy often and know the value of).
- **UX:**
  - The basic form is just **name + kcal per 100 g** (or per item, via a basis choice).
  - An expandable section holds the optional fields: protein, carbs, fat, sugar, fibre, serving size, barcode.
  - A **Share** toggle, on by default for per-100 g Foods and off by default for per-item Foods. A Shared food can't be made private again (E0-6), so the toggle is only available while the Food is private.
- **Depends on:** E10-1, E1-3.

### E10-4: Food detail and edit
- **Status:** Not started
- **What:** view and edit a Food.
- **Rules:**
  - Anyone can edit a Shared food.
  - Edits never change existing Entries or Recipes, because both are snapshots.
- **UX:** small text shows who **created** it, who **last edited** it, and **when**.
- **Issue:** users can currently read only their own `users` record, so other people's names aren't available. This item needs to expose them (names only).
- **Depends on:** E10-2.

### E10-5: Delete a Food
- **Status:** Not started
- **What:** delete a Food.
- **Rules:**
  - Only the **creator** or the **admin** can delete.
  - For the admin, Delete is visible on every Food; for creators, only on their own.
- **Depends on:** E10-4.

### E10-6: Shared food pool
- **Status:** Not started
- **What:** Foods with is_shared = true are visible to and searchable by all users. Private Foods are visible only to their creator.
- **Context:** all other user data (Entries, Recipes, Exercise, Weigh-ins, Settings) is private to each person.
- **Depends on:** E10-3.

---

## E11: Recipes

### E11-1: Recipes list
- **Status:** Not started
- **What:** the Recipes tab in Library lists the user's Recipes. Recipes are always private.
- **Depends on:** E10-1.

### E11-2: Create and edit a Recipe
- **Status:** Not started
- **What:** create or edit a Recipe with a name and ingredients.
- **UX:**
  - Ingredients are added through the same search as the add flow: Foods, Database results and Recents.
  - An **inline quick add** (name + kcal, e.g. "olive oil, 120 kcal") is also available.
- **Rules:**
  - Ingredient values are **copied** when added, with no reference to the source item.
  - Per-item ingredients add their kcal to the total even when the Recipe is measured by cooked weight.
  - Editing a Recipe never changes past Entries.
- **Depends on:** E11-1, E7-2, E1-4.

### E11-3: Portions and cooked weight
- **Status:** Not started
- **What:** a Recipe can define **number of portions**, **cooked weight in grams**, or both.
- **Context:** cooked weight is more accurate for home cooking (weigh your plate and log the grams), since raw and cooked weights differ and portions are rarely equal.
- **Depends on:** E11-2.

### E11-4: Log a Recipe
- **Status:** Not started
- **What:** Recipes appear in add-flow search (with a Recipe source tag, ranked with Recents) and are logged through the amount screen.
- **UX:** units are **portion**, and **grams** when cooked weight is set.
- **Rules:** with a cooked weight, the Entry stores values per 100 g; otherwise per portion. Without portions or a cooked weight, one portion is the whole Recipe.
- **Depends on:** E11-3, E7-3, E7-8.

### E11-5: Save selected Entries as a Recipe
- **Status:** Not started
- **What:** a bulk action that creates a new Recipe from the selected Entries. This covers ad-hoc meals logged as separate items.
- **Rules:** the original Entries stay **untouched**. No replacing and no merging, since the meal was logged accurately.
- **UX:** the user can set portions or cooked weight for the new Recipe.
- **Depends on:** E6-3, E11-3.

---

## E12: Exercise

### E12-1: Add exercise
- **Status:** Not started
- **What:** log Exercise with just a **name and kcal burned**, from the Exercise section's "+".
- **Context:**
  - No AI estimate for exercise (the user has a sport watch).
  - No workout plans.
  - Logged exercise kcal count toward Remaining.
- **Depends on:** E5-9, E1-6.

---

## E13: Weight

### E13-1: Log a Weigh-in from History
- **Status:** Not started
- **What:** a small **"+"** on the History screen logs a **Weigh-in** (date + kg).
- **Context:** weight is not the main focus, so there is nothing for it on Today. The Settings current weight field (E4-7) uses the same data.
- **Depends on:** E14-1, E1-6.

---

## E14: History

### E14-1: History screen
- **Status:** Not started
- **What:** the History view, holding the calendar, charts, 7-day average and the Weigh-in "+".
- **Depends on:** E3-2.

### E14-2: Colour-coded calendar
- **Status:** Not started
- **What:** a calendar where each Day is coloured:
  - **Green:** within range (at or under Target × (1 + tolerance))
  - **Red:** exceeded
  - **Grey:** not logged
- **Rules:**
  - When "Exercise enabled" is on, exercise counts toward the Target.
  - Any single Entry makes a Day "logged".
  - There is no "too low" state.
- **Depends on:** E14-1, E4-6.

### E14-3: Open a Day from the calendar
- **Status:** Not started
- **What:** tapping a date in the calendar opens that Day in the Day view.
- **Depends on:** E14-2, E5-1.

### E14-4: Daily calorie bar chart
- **Status:** Not started
- **What:** a bar chart of daily calorie intake with the **Target line**.
- **Depends on:** E14-1.

### E14-5: Weight trend chart
- **Status:** Not started
- **What:** a weight trend line from Weigh-ins.
- **Depends on:** E14-1, E13-1.

### E14-6: 7-day average
- **Status:** Not started
- **What:** a single number: the average daily kcal over the last 7 days.
- **Depends on:** E14-1.
