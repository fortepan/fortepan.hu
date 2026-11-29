import { trigger, lang } from "../js/utils"

// Maintenance mode for Drupal server work (e.g. moving the database to a new server).
// When true, every operation that would write into the Drupal database is disabled: everyone is treated as
// signed out, the signin/signup/password dialogs show a "temporarily unavailable" message instead of opening,
// and every write API call is stopped before it is sent. Set to false to restore normal behaviour.
export const MAINTENANCE_MODE = false

// Used by the dialogs that lead to Drupal writes: in maintenance mode it shows the message and returns true,
// so the dialog doesn't open
export const isMaintenanceBlocked = () => {
  if (MAINTENANCE_MODE) {
    trigger("snackbar:show", { message: lang("maintenance_unavailable"), status: "error", autoHide: true })
  }

  return MAINTENANCE_MODE
}

// Called first in every API function that writes to Drupal: in maintenance mode it stops the request
export const assertWritable = () => {
  if (MAINTENANCE_MODE) throw lang("maintenance_unavailable")
}
