import { motion } from 'motion/react'

import { useMotionMode } from '../../hooks/useMotionMode.js'
import { useTilt } from '../../hooks/useTilt.js'

const MAX_TILT_DEG = 6

/** Tilts its content towards the cursor. Flat on touch and under reduced motion. */
export function TiltCard({ className = '', children }) {
  const enabled = useMotionMode() === 'full'
  const { rotateX, rotateY, handlers } = useTilt({
    maxX: MAX_TILT_DEG,
    maxY: MAX_TILT_DEG,
    enabled,
  })

  return (
    <div className={`perspective-(--perspective-card) ${className}`} {...handlers}>
      <motion.div style={{ rotateX, rotateY }}>{children}</motion.div>
    </div>
  )
}
