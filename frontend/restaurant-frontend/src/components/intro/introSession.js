/*
 * Decides, once per page load, whether the Home brand entrance plays.
 *
 * Rules:
 * - It plays only when the first page load of this browser tab is Home ("/").
 * - The "seen" flag is written to sessionStorage as soon as the first page of
 *   the session loads, whichever route it is. So reloads, in-app navigation and
 *   landing on another route first never play it. A new tab plays it again.
 * - If storage is blocked, it plays once per page load.
 * - With prefers-reduced-motion it never plays.
 * - Set VITE_INTRO_ENABLED=false to disable it entirely.
 */

export const INTRO_ENABLED = import.meta.env.VITE_INTRO_ENABLED !== 'false'

const STORAGE_KEY = 'vesper:intro-seen'

function decide() {
  let seen = false
  try {
    seen = window.sessionStorage.getItem(STORAGE_KEY) === '1'
    window.sessionStorage.setItem(STORAGE_KEY, '1')
  } catch {
    // Storage is blocked: fall through and play once per page load.
  }
  if (!INTRO_ENABLED || seen) return false
  if (window.location.pathname !== '/') return false
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  return true
}

export const PLAY_INTRO = decide()

// Set before React's first paint so the page entrance is held under the overlay.
if (PLAY_INTRO) document.documentElement.dataset.intro = 'hold'
