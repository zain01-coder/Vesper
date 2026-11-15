import { useEffect, useState } from 'react'

import { BRAND } from '../../content/placeholderCopy.js'
import './intro.css'
import { PLAY_INTRO } from './introSession.js'

/*
 * The Home brand entrance: "the horizon opens".
 *
 * A signal-yellow line draws exactly where the hero's horizon rule sits, the
 * name rises onto it, then the dark above and below the line retracts away
 * from it, so the page opens from the line outwards. The line never leaves:
 * when the overlay unmounts, the hero's own rule is already underneath it.
 *
 * This is a brand moment, not a loader. It never waits for API data.
 * To remove it, delete this folder and the <Intro /> line in App.jsx.
 *
 * Phase timings here pair with the durations at the top of intro.css.
 */
const READY_TIMEOUT_MS = 1500 // hero not ready by now: skip the reveal and fade to the page
const REVEAL_AT_MS = 1450 // the page starts to open and becomes usable
const END_AT_MS = 2100 // overlay is gone
const FADE_MS = 250 // skip and timeout fallback

function heroReady() {
  const displayFont = getComputedStyle(document.documentElement).getPropertyValue('--font-display')
  const tasks = [document.fonts.load(`400 1em ${displayFont}`, BRAND.name)]
  // Once real photography exists, the hero <img> carries data-hero-image.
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

/** Where the hero's horizon rule is, so the intro line lands exactly on it. */
function measureHorizon() {
  const rect = document.querySelector('[data-horizon]')?.getBoundingClientRect()
  const height = window.innerHeight
  if (rect && rect.width > 0 && rect.top > height * 0.25 && rect.top < height * 0.95) {
    return { '--line-y': `${rect.top}px`, '--line-x': `${rect.left}px`, '--line-w': `${rect.width}px` }
  }
  return null // fall back to the defaults in intro.css
}

export function Intro() {
  const [phase, setPhase] = useState(PLAY_INTRO ? 'wait' : 'done')
  const [line, setLine] = useState(null)
  const [played, setPlayed] = useState(false)

  useEffect(() => {
    if (!PLAY_INTRO) return undefined

    const root = document.documentElement
    const timers = []
    let settled = false
    root.dataset.intro = 'hold'

    const later = (fn, ms) => timers.push(window.setTimeout(fn, ms))
    const stopListening = () => {
      window.removeEventListener('keydown', skip)
      window.removeEventListener('click', skip)
    }
    const finish = () => {
      root.dataset.intro = 'done'
      setPhase('done')
    }
    // Skip, or hero not ready in time: no reveal, fade straight to the page.
    function skip() {
      if (settled) return
      settled = true
      stopListening()
      timers.forEach(window.clearTimeout)
      root.dataset.intro = 'reveal'
      setPhase('fade')
      later(finish, FADE_MS)
    }
    const play = () => {
      setLine(measureHorizon())
      setPlayed(true)
      setPhase('play')
      later(() => {
        settled = true
        stopListening()
        root.dataset.intro = 'reveal'
        setPhase('reveal')
      }, REVEAL_AT_MS)
      later(finish, END_AT_MS)
    }

    let started = false
    window.addEventListener('keydown', skip)
    window.addEventListener('click', skip)
    later(() => {
      if (!started) skip()
    }, READY_TIMEOUT_MS)
    heroReady()
      .catch(() => {})
      .then(() => {
        if (settled) return
        started = true
        play()
      })

    return () => {
      settled = true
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
      {/* Mounted only once the line position is known, so nothing ever moves. */}
      {played && (
        <>
          <div className="intro__sky">
            {/* Announced once as "VESPER". Not a heading: the page keeps its single h1. */}
            <div className="intro__name" role="img" aria-label={BRAND.name}>
              {[...BRAND.name].map((letter, index) => (
                <span
                  key={index}
                  aria-hidden="true"
                  className="intro__letter"
                  style={{ '--i': index }}
                >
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
