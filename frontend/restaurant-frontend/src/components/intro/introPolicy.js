const STORAGE_KEY = 'vesper:intro-seen'

/** Decide from this tab's first route and record that the session has started. */
export function decideIntroOnPageLoad({ enabled, pathname, reducedMotion, storage }) {
  let seen = false
  try {
    seen = storage.getItem(STORAGE_KEY) === '1'
    storage.setItem(STORAGE_KEY, '1')
  } catch {
    // If storage is blocked, this page load can play once; no state survives it.
  }
  return enabled && !seen && pathname === '/' && !reducedMotion
}
