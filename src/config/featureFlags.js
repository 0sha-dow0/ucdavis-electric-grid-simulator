/**
 * Feature flags for the simulator.
 *
 * READ_ONLY:
 *   When true, the photo carousel becomes view-only:
 *     - "+ Add Photo" button is hidden
 *     - Edit caption / delete / set-as-main affordances are hidden
 *     - User uploads from IndexedDB are NOT loaded (only bundled photos display)
 *     - Camera badges only appear over areas that have bundled photos
 *
 *   To re-enable uploads later, change this to false. Existing IndexedDB
 *   data on each device will become visible again — nothing is deleted by
 *   read-only mode, it's just not displayed.
 */
export const READ_ONLY = true;
