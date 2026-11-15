/*
 * The Home hero's 3D scene, in one place.
 *
 * Every layer is a full-size box inside one perspective whose vanishing point
 * sits on the horizon rule. A layer at depth z is drawn p / (p - z) times
 * larger by the perspective, so each layer is counter-scaled by (p - z) / p.
 * At rest the page is therefore pixel-identical to the flat layout; the depth
 * only shows when the scene tilts or the layers separate on scroll.
 */

export const PERSPECTIVE_PX = 1200

/** Cursor tilt, in degrees. The scene hinges on the horizon rule. */
export const TILT = { maxX: 6, maxY: 9 }

/** translateZ of each layer, in px. Negative is further away. */
export const DEPTH = {
  far: -260, // atmosphere: last light and the ghost wordmark
  plate: -110, // back plate behind the photo frame
  visual: 0, // the photo frame
  type: 60, // eyebrow and headline
  detail: 130, // the service card that floats in front of the headline
}

/**
 * How far each layer travels (px) while the hero scrolls out of view.
 * Positive lags behind the page; negative leaves faster than the page.
 */
export const SCROLL_TRAVEL = {
  full: { far: 130, plate: 44, visual: -24, type: -84, detail: -150 },
  touch: { far: 56, plate: -20, visual: -20, type: 0, detail: 0 },
  reduced: { far: 0, plate: 0, visual: 0, type: 0, detail: 0 },
}

/** How far the atmosphere slides against the cursor, in px. */
export const FAR_POINTER_SHIFT_PX = 36

export const counterScale = (depth) => (PERSPECTIVE_PX - depth) / PERSPECTIVE_PX
