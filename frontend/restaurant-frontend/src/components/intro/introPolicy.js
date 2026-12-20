/**
 * Decide, once per page load, whether the Home intro plays.
 *
 * navigationType comes from the Navigation Timing API: 'navigate' means the
 * visitor typed or pasted the URL, or followed a link or bookmark. 'reload' and
 * 'back_forward' never play. When the browser cannot say, treat it as 'navigate'.
 */
export function decideIntroOnPageLoad({ enabled, pathname, reducedMotion, navigationType }) {
  const freshVisit = navigationType === undefined || navigationType === 'navigate'
  return enabled && pathname === '/' && !reducedMotion && freshVisit
}
