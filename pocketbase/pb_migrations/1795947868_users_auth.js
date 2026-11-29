/// <reference path="../pb_data/types.d.ts" />

// Authentication rules for the `users` collection (E0-7). Accounts are created by
// the owner's script (E2-1); this only locks down what an account can do.

const NINETY_DAYS = 60 * 60 * 24 * 90

migrate((app) => {
  const users = app.findCollectionByNameOrId("users")

  // Long-lived login: users rarely have to sign in again. Each authRefresh issues a
  // fresh token, so the app stays signed in as long as it is opened within 90 days.
  users.authToken.duration = NINETY_DAYS

  // Email + password only.
  users.passwordAuth.enabled = true
  users.oauth2.enabled = false
  users.otp.enabled = false
  users.mfa.enabled = false

  // Users cannot change their password at this stage (the owner's script does it),
  // and cannot change their login email either.
  users.updateRule =
    "id = @request.auth.id" +
    " && @request.body.password:isset = false" +
    " && @request.body.passwordConfirm:isset = false" +
    " && @request.body.oldPassword:isset = false" +
    " && @request.body.email:isset = false"

  app.save(users)
}, (app) => {
  // Revert to PocketBase's defaults.
  const users = app.findCollectionByNameOrId("users")

  users.authToken.duration = 60 * 60 * 24 * 7
  users.oauth2.enabled = false
  users.otp.enabled = false
  users.mfa.enabled = false
  users.updateRule = "id = @request.auth.id"

  app.save(users)
})
