import { useReducedMotion } from 'motion/react'
import { useSyncExternalStore } from 'react'

const FINE_POINTER = '(hover: hover) and (pointer: fine)'

function subscribe(onChange) {
  const query = window.matchMedia(FINE_POINTER)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

const getSnapshot = () => window.matchMedia(FINE_POINTER).matches

/**
 * Which motion tier this device gets:
 * 'full'    mouse or trackpad: cursor tilt, magnetic pull, full parallax
 * 'touch'   no hover: no tilt, simpler parallax
 * 'reduced' the user asked for reduced motion: layers stay, movement goes
 */
export function useMotionMode() {
  const reduced = useReducedMotion()
  const finePointer = useSyncExternalStore(subscribe, getSnapshot, () => false)
  if (reduced) return 'reduced'
  return finePointer ? 'full' : 'touch'
}
