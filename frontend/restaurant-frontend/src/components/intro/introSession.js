/*
 * Decides, once per page load, whether the Home brand entrance plays.
 *
 * Rules:
 * - It plays when the visitor arrives on Home ("/") with a fresh visit: typing
 *   or pasting the URL, or following a link or bookmark.
 * - A reload or back/forward navigation never plays it.
 * - In-app navigation never plays it (Intro.jsx only starts once per page load).
 * - With prefers-reduced-motion it never plays.
 * - Set VITE_INTRO_ENABLED=false to disable it entirely.
 */

export const INTRO_ENABLED = import.meta.env.VITE_INTRO_ENABLED !== 'false'

import { decideIntroOnPageLoad } from './introPolicy.js'

function navigationType() {
  try {
    return performance.getEntriesByType('navigation')[0]?.type
  } catch {
    return undefined
  }
}

function decide() {
  return decideIntroOnPageLoad({
    enabled: INTRO_ENABLED,
    pathname: window.location.pathname,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    navigationType: navigationType(),
  })
}

export const PLAY_INTRO = decide()

// Set before React's first paint so the page entrance is held under the overlay.
if (PLAY_INTRO) document.documentElement.dataset.intro = 'hold'
