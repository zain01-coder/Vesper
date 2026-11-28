import { useEffect, useState } from 'react'

import { BRAND } from '../../content/placeholderCopy.js'
import './intro.css'
import { PLAY_INTRO } from './introSession.js'

/*
 * The horizon opens outward: the yellow rule remains aligned with the hero's
 * own rule while the dark sky and ground retract in opposite directions.
 * This gives VESPER one continuous entrance into the Home page.
 */
const READY_TIMEOUT_MS = 1500
const REVEAL_AT_MS = 1450
const END_AT_MS = 2100
const FADE_MS = 250

function heroReady() {
  const displayFont = getComputedStyle(document.documentElement).getPropertyValue('--font-display')
  const tasks = [document.fonts.load(`400 1em ${displayFont}`, BRAND.name)]
  const image = document.querySelector('img[data-hero-image]')
  if (image && !image.complete) {
    tasks.push(
      new Promise((resolve) => {
        image.addEventListener('load', resolve, { once: true })
        image.addEventListener('error', resolve, { once: true })
      }),
    )
  }
  return Promise.all(tasks)
}

/** Position the intro rule on the Home hero rule so it remains one visual object. */
function measureHorizon() {
  const rect = document.querySelector('[data-horizon]')?.getBoundingClientRect()
  const height = window.innerHeight
  if (rect && rect.width > 0 && rect.top > height * 0.25 && rect.top < height * 0.95) {
    return { '--line-y': `${rect.top}px`, '--line-x': `${rect.left}px`, '--line-w': `${rect.width}px` }
  }
  return null
}

export function Intro() {
  const [phase, setPhase] = useState(PLAY_INTRO ? 'wait' : 'done')
  const [line, setLine] = useState(null)
  const [played, setPlayed] = useState(false)

  useEffect(() => {
    if (!PLAY_INTRO) return undefined

    const root = document.documentElement
    const timers = []
    let ending = false
    let finished = false
    root.dataset.intro = 'hold'

    const later = (fn, ms) => timers.push(window.setTimeout(fn, ms))
    const stopListening = () => {
      window.removeEventListener('keydown', skip)
      window.removeEventListener('click', skip)
    }
    const finish = () => {
      if (finished) return
      finished = true
      stopListening()
      root.dataset.intro = 'done'
      setPhase('done')
    }
    function skip() {
      if (ending || finished) return
      ending = true
      stopListening()
      timers.forEach(window.clearTimeout)
      root.dataset.intro = 'fade'
      setPhase('fade')
      later(finish, FADE_MS)
    }
    const play = () => {
      setLine(measureHorizon())
      setPlayed(true)
      setPhase('play')
      later(() => {
        if (ending || finished) return
        root.dataset.intro = 'reveal'
        setPhase('reveal')
      }, REVEAL_AT_MS)
      later(finish, END_AT_MS)
    }

    let started = false
    window.addEventListener('keydown', skip)
    window.addEventListener('click', skip)
    later(() => {
      if (!started && !ending) skip()
    }, READY_TIMEOUT_MS)
    heroReady().then(
      () => {
        if (ending || finished) return
        started = true
        play()
      },
      () => {
        // A failed font request is not ready; show the page without the reveal.
        if (!ending && !finished) skip()
      },
    )

    return () => {
      finished = true
      stopListening()
      timers.forEach(window.clearTimeout)
      root.dataset.intro = 'done'
    }
  }, [])

  if (phase === 'done') return null

  return (
    <div
      className="intro"
      data-phase={phase}
      data-played={played ? '' : undefined}
      style={line ?? undefined}
    >
      {played && (
        <>
          <div className="intro__sky">
            <div className="intro__name" role="img" aria-label={BRAND.name}>
              {[...BRAND.name].map((letter, index) => (
                <span key={index} aria-hidden="true" className="intro__letter" style={{ '--i': index }}>
                  {letter}
                </span>
              ))}
            </div>
          </div>
          <div className="intro__ground">
            <p className="intro__tagline label">{BRAND.tagline}</p>
            <p className="intro__skip">Press any key or tap to skip</p>
          </div>
          <div className="intro__line" />
        </>
      )}
    </div>
  )
}
