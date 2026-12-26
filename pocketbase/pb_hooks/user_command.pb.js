/// <reference path="../pb_data/types.d.ts" />

// Console command for managing accounts (E2-1). There is no signup, and users
// can't change their own email, password or role, so the owner does it here:
//
//   npm run pb -- user create anna@example.com "Anna"
//   npm run pb -- user create anna@example.com "Anna" --role admin
//   npm run pb -- user update anna@example.com --reset-password
//   npm run pb -- user update anna@example.com --email new@example.com --role user
//   npm run pb -- user list
//
// On the Pi, run the PocketBase binary with the same --dir, --migrationsDir and
// --hooksDir as the service. The server can stay running.
//
// Passwords are generated and printed once, so they never end up in the shell
// history. Changing a password or email logs the user out on all devices.

(() => {
  const user = new Command({ use: "user", short: "Manages app user accounts" })

  const create = new Command({
    use: "create <email> <name>",
    silenceUsage: true, // on errors, show only the message
    short: "Creates a user and prints the generated password",
    example: 'user create anna@example.com "Anna" --role admin',
    args: (cmd, args) => {
      if (args.length !== 2 || !args[1].trim()) throw new Error('expected <email> and <name> (put a name with spaces in quotes)')
    },
    runE: (cmd, args) => {
      const record = new Record($app.findCollectionByNameOrId("users"))
      const password = $security.randomString(16)
      record.setEmail(args[0])
      record.set("name", args[1])
      record.set("role", cmd.flags().getString("role"))
      record.setVerified(true)
      record.setPassword(password)
      $app.save(record)

      console.log(`Created ${record.email()} (${record.getString("role")})`)
      console.log(`Password: ${password}`)
    },
  })
  create.flags().string("role", "user", "user or admin")

  const update = new Command({
    use: "update <email>",
    silenceUsage: true, // on errors, show only the message
    short: "Changes a user's email, name, role or password",
    example: "user update anna@example.com --reset-password",
    args: (cmd, args) => {
      if (args.length !== 1) throw new Error("expected <email>")
    },
    runE: (cmd, args) => {
      const flags = cmd.flags()
      const changes = ["email", "name", "role"].filter((name) => flags.changed(name))
      const resetPassword = flags.getBool("reset-password")
      if (!changes.length && !resetPassword) {
        throw new Error("nothing to change; see --help for the options")
      }

      if (flags.changed("name") && !flags.getString("name").trim()) {
        throw new Error("the name can't be empty")
      }

      let record
      try {
        record = $app.findAuthRecordByEmail("users", args[0])
      } catch (_) {
        throw new Error(`no user with email ${args[0]}`)
      }
      changes.forEach((name) => record.set(name, flags.getString(name)))
      const password = $security.randomString(16)
      if (resetPassword) record.setPassword(password)
      $app.save(record)

      console.log(`Updated ${record.email()} (${record.getString("role")})`)
      if (resetPassword) console.log(`Password: ${password}`)
    },
  })
  update.flags().string("email", "", "new email")
  update.flags().string("name", "", "new name")
  update.flags().string("role", "", "user or admin")
  update.flags().bool("reset-password", false, "set and print a new generated password")

  const list = new Command({
    use: "list",
    silenceUsage: true, // on errors, show only the message
    short: "Lists all users",
    runE: () => {
      $app.findRecordsByFilter("users", "", "email", 0, 0).forEach((record) => {
        console.log([record.email(), record.getString("role"), record.getString("name")].join("\t"))
      })
    },
  })

  user.addCommand(create, update, list)
  $app.rootCmd.addCommand(user)
})()
