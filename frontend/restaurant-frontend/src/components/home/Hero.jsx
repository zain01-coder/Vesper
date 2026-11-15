import { motion, useScroll, useTransform } from 'motion/react'
import { useRef } from 'react'

import { BRAND, HOME_COPY } from '../../content/placeholderCopy.js'
import { useMotionMode } from '../../hooks/useMotionMode.js'
import { useTilt } from '../../hooks/useTilt.js'
import { Button } from '../ui/Button.jsx'
import { Container } from '../ui/Container.jsx'
import { Magnetic } from '../ui/Magnetic.jsx'
import { PhotoFrame } from '../ui/PhotoFrame.jsx'
import { Surface } from '../ui/Surface.jsx'
import './hero.css'
import {
  DEPTH,
  FAR_POINTER_SHIFT_PX,
  PERSPECTIVE_PX,
  SCROLL_TRAVEL,
  TILT,
  counterScale,
} from './heroScene.js'

/*
 * The hero photograph. No photo exists yet, so the frame shows a labelled slot.
 * When the real file is in public/images/, set:
 *   { src: '/images/hero-karahi.jpg', width: 1600, height: 2000 }
 */
const HERO_PHOTO = null

/** Start time of one entrance step. The schedule is at the top of hero.css. */
const at = (name) => ({ '--enter-at': `var(--at-${name})` })

/** Style for one full-size scene layer at a real depth, with its scroll travel. */
function useLayer(progress, depth, travel) {
  const y = useTransform(progress, [0, 1], [0, travel])
  return { y, z: depth, scale: counterScale(depth), transformOrigin: '50% 100%' }
}

export function Hero() {
  const copy = HOME_COPY.hero
  const sectionRef = useRef(null)
  const mode = useMotionMode()
  const travel = SCROLL_TRAVEL[mode]

  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end start'] })
  const { rotateX, rotateY, pointerX, handlers } = useTilt({ ...TILT, enabled: mode === 'full' })

  const far = useLayer(scrollYProgress, DEPTH.far, travel.far)
  const plate = useLayer(scrollYProgress, DEPTH.plate, travel.plate)
  const visual = useLayer(scrollYProgress, DEPTH.visual, travel.visual)
  const type = useLayer(scrollYProgress, DEPTH.type, travel.type)
  const detail = useLayer(scrollYProgress, DEPTH.detail, travel.detail)
  const farX = useTransform(pointerX, [-0.5, 0.5], [FAR_POINTER_SHIFT_PX, -FAR_POINTER_SHIFT_PX])

  return (
    <section ref={sectionRef} className="hero flex min-h-svh flex-col pt-nav" {...handlers}>
      <Container className="relative flex flex-1 flex-col justify-end">
        <div className="hero__stage" style={{ perspective: PERSPECTIVE_PX }}>
          <motion.div className="hero__scene" style={{ rotateX, rotateY }}>
            {/* Depth 1, atmosphere: the last light on the horizon and the ghost wordmark. */}
            <motion.div className="hero__layer" style={{ ...far, x: farX }} aria-hidden="true">
              <div className="hero__far" data-enter style={at('far')}>
                <div className="hero__glow" />
                <span className="hero__ghost">{BRAND.name}</span>
                <div className="hero__vignette" />
              </div>
            </motion.div>

            {/* Depth 2, the main visual: a back plate, then the photo frame in front of it. */}
            <motion.div className="hero__layer" style={plate} aria-hidden="true">
              <div className="hero__slot">
                <div
                  className="hero__plate"
                  data-enter
                  style={{ ...at('plate'), '--enter-distance': 'var(--enter-distance-m)' }}
                />
              </div>
            </motion.div>
            <motion.div className="hero__layer" style={visual}>
              <div
                className="hero__slot"
                data-enter
                style={{ ...at('frame'), '--enter-distance': 'var(--enter-distance-l)' }}
              >
                <div className="hero__frame" data-photo={HERO_PHOTO ? '' : undefined}>
                  <PhotoFrame
                    {...(HERO_PHOTO ?? {})}
                    data-hero-image={HERO_PHOTO ? '' : undefined}
                    labels="top"
                    subject="Hero dish, Chicken Karahi at the pass"
                    shot="45 degree hero, shallow focus, dark background, one warm key light. 4:5 crop."
                    className="size-full"
                  />
                </div>
              </div>
            </motion.div>

            {/* Depth 3, type: the headline deliberately overlaps the frame. */}
            <motion.div className="hero__layer" style={type}>
              <div className="hero__type">
                <p
                  className="label text-ink-muted"
                  data-enter
                  style={{ ...at('eyebrow'), '--enter-distance': 'var(--enter-distance-s)' }}
                >
                  {copy.eyebrow}
                </p>
                <h1 className="pointer-events-auto mt-4 font-display text-hero tracking-tight text-ink">
                  {copy.headlineLines.map((line, index) => (
                    <span key={line} className="line-mask">
                      <span data-enter style={at(`line-${index + 1}`)}>
                        {line}{' '}
                      </span>
                    </span>
                  ))}
                </h1>
              </div>
            </motion.div>

            {/* Depth 4, foreground: the service card floats in front of the headline. */}
            <motion.div className="hero__layer" style={detail}>
              <div
                className="hero__detail"
                data-enter
                style={{ ...at('detail'), '--enter-distance': 'var(--enter-distance-m)' }}
              >
                <Surface level={3} className="shadow-lift px-4 py-3">
                  <p className="label text-signal">{copy.serviceLabel}</p>
                  <p className="mt-1 text-small font-semibold text-ink">{copy.hours}</p>
                  <p className="text-small text-ink-muted">{copy.address}</p>
                </Surface>
              </div>
            </motion.div>
          </motion.div>
        </div>

        {/* The horizon: the signature rule everything above stands on. */}
        <hr data-horizon className="horizon relative" />

        <div className="hero__ground flex flex-col gap-6 py-6 lg:flex-row lg:items-center lg:justify-between lg:py-8">
          <div className="flex gap-3">
            <Magnetic className="max-md:flex-1">
              <Button
                to="/menu"
                className="flex-1"
                data-enter
                style={{ ...at('cta'), '--enter-distance': 'var(--enter-distance-s)' }}
              >
                {copy.primaryAction}
              </Button>
            </Magnetic>
            <Button
              to="/menu"
              variant="ghost"
              className="max-md:flex-1"
              data-enter
              style={{ ...at('cta-2'), '--enter-distance': 'var(--enter-distance-s)' }}
            >
              {copy.secondaryAction}
            </Button>
          </div>
          <p
            className="max-w-prose text-body text-ink-muted lg:max-w-80"
            data-enter
            style={{ ...at('support'), '--enter-distance': 'var(--enter-distance-m)' }}
          >
            {copy.body}
          </p>
        </div>
      </Container>

      <div className="hero__grain" aria-hidden="true" />
    </section>
  )
}
