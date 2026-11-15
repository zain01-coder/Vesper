import { useMotionValue, useSpring, useTransform } from 'motion/react'

/** Shared spring for everything that follows the pointer. Damped, no overshoot wobble. */
export const POINTER_SPRING = { stiffness: 150, damping: 20, mass: 0.6 }

/**
 * Spring-damped pointer tilt. Put `handlers` on a static element (the hit area)
 * and `rotateX` / `rotateY` on the element that tilts, so the hit area never
 * moves under the cursor. `pointerX` / `pointerY` run from -0.5 to 0.5.
 */
export function useTilt({ maxX, maxY, enabled }) {
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const pointerX = useSpring(x, POINTER_SPRING)
  const pointerY = useSpring(y, POINTER_SPRING)
  const rotateY = useTransform(pointerX, [-0.5, 0.5], [-maxY, maxY])
  const rotateX = useTransform(pointerY, [-0.5, 0.5], [maxX, -maxX])

  const handlers = enabled
    ? {
        onPointerMove(event) {
          if (event.pointerType !== 'mouse') return
          const rect = event.currentTarget.getBoundingClientRect()
          x.set((event.clientX - rect.left) / rect.width - 0.5)
          y.set((event.clientY - rect.top) / rect.height - 0.5)
        },
        onPointerLeave() {
          x.set(0)
          y.set(0)
        },
      }
    : {}

  return { rotateX, rotateY, pointerX, pointerY, handlers }
}
