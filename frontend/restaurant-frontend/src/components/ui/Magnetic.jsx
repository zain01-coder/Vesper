import { motion, useMotionValue, useSpring } from 'motion/react'

import { useMotionMode } from '../../hooks/useMotionMode.js'
import { POINTER_SPRING } from '../../hooks/useTilt.js'

const MAX_PULL_PX = 10

/**
 * Pulls its child a few pixels towards the cursor. Mouse only: touch and
 * reduced-motion users get the plain control. The outer span is the static
 * field the cursor is measured against, so the target never runs away.
 */
export function Magnetic({ className = '', children }) {
  const enabled = useMotionMode() === 'full'
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const pullX = useSpring(x, POINTER_SPRING)
  const pullY = useSpring(y, POINTER_SPRING)

  function onPointerMove(event) {
    if (!enabled || event.pointerType !== 'mouse') return
    const rect = event.currentTarget.getBoundingClientRect()
    const dx = (event.clientX - rect.left) / rect.width - 0.5
    const dy = (event.clientY - rect.top) / rect.height - 0.5
    x.set(dx * 2 * MAX_PULL_PX)
    y.set(dy * 2 * MAX_PULL_PX)
  }

  function onPointerLeave() {
    x.set(0)
    y.set(0)
  }

  return (
    <span
      className={`-m-3 inline-flex p-3 ${className}`}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      <motion.span className="inline-flex flex-1" style={{ x: pullX, y: pullY }}>
        {children}
      </motion.span>
    </span>
  )
}
