/// <reference path="../pb_data/types.d.ts" />

// Baseline app settings that must be the same in dev and on the Pi.
// App settings live in pb_data (not in migrations), so anything set only in the
// admin UI never reaches production. Environment-specific values (app URL,
// trusted proxy headers, backups/S3 credentials) are set on the Pi, not here.

const LOG_LEVEL_WARN = 4 // slog levels: DEBUG -4, INFO 0, WARN 4, ERROR 8

migrate((app) => {
  const settings = app.settings()

  settings.meta.appName = "foxeats"

  // The Pi runs from an SD card: keep few logs and skip routine INFO entries
  // (successful requests); warnings and errors are still recorded.
  settings.logs.maxDays = 3
  settings.logs.minLevel = LOG_LEVEL_WARN

  app.save(settings)

  // No public signup: users are created by the owner's provisioning script (E2-1).
  // A null rule means superusers only.
  const users = app.findCollectionByNameOrId("users")
  users.createRule = null
  app.save(users)
}, (app) => {
  // Revert to PocketBase's defaults.
  const settings = app.settings()

  settings.meta.appName = "Acme"
  settings.logs.maxDays = 5
  settings.logs.minLevel = 0

  app.save(settings)

  const users = app.findCollectionByNameOrId("users")
  users.createRule = ""
  app.save(users)
})
