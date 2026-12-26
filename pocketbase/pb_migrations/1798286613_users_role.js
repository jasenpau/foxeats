/// <reference path="../pb_data/types.d.ts" />

// User role (E1-2), and the rules that keep users from changing it themselves.

migrate((app) => {
  const users = app.findCollectionByNameOrId("users")

  users.fields.add(new SelectField({
    name: "role",
    values: ["user", "admin"],
    maxSelect: 1,
    required: true,
  }))

  users.updateRule += " && @request.body.role:isset = false"

  // Accounts are managed by the owner. Deleting one also deletes its data, so
  // it must not be possible through the API with a regular login.
  users.deleteRule = null

  app.save(users)

  // Accounts created before this field existed.
  app.db().newQuery("UPDATE users SET role = 'user' WHERE role = ''").execute()
}, (app) => {
  const users = app.findCollectionByNameOrId("users")

  users.updateRule = users.updateRule.replace(" && @request.body.role:isset = false", "")
  users.deleteRule = "id = @request.auth.id"
  users.fields.removeByName("role")

  app.save(users)
})
