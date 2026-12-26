/// <reference path="../pb_data/types.d.ts" />

// Deleting a user keeps their shared foods and deletes the private ones.
// Everything else they own is removed by the relations' cascade delete.
onRecordDelete((e) => {
  const originalApp = e.app
  try {
    originalApp.runInTransaction((txApp) => {
      e.app = txApp
      txApp
        .findAllRecords("food_items", $dbx.hashExp({ created_by: e.record.id, is_shared: false }))
        .forEach((food) => txApp.delete(food))
      e.next()
    })
  } finally {
    e.app = originalApp
  }
}, "users")
