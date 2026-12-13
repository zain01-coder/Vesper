import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, useInView, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { Link } from 'react-router'

import { fetchPublicSettings } from '../../api/settings.js'
import { BRAND, FOOTER_COPY } from '../../content/placeholderCopy.js'
import { FOOTER_CONFIG } from '../../content/footerConfig.js'
import { t } from '../../lib/motion.js'
import { useQuery } from '../../hooks/useQuery.js'
import { Container } from '../ui/Container.jsx'
import './footer.css'

const HOURS_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const LINK_CLASS = 'inline-flex min-h-touch items-center text-small text-ink-muted transition-colors duration-(--duration-micro) hover:text-ink focus-visible:text-ink'
const SOCIAL_LINKS = FOOTER_CONFIG.socials

function formatTime(value) {
  if (!value) return ''
  const [hour, minute] = value.split(':').map(Number)
  const suffix = hour >= 12 ? 'pm' : 'am'
  const displayHour = hour % 12 || 12
  return `${displayHour}${minute ? `:${String(minute).padStart(2, '0')}` : ''} ${suffix}`
}

function OpeningHours({ rows }) {
  if (!rows?.length) return <p className="mt-3 text-small text-ink-muted">Hours are not available.</p>
  return (
    <ul className="mt-3 grid gap-1 text-small text-ink-muted">
      {rows.map((row, index) => (
        <li key={row.weekday ?? HOURS_DAYS[index]} className="flex justify-between gap-3">
          <span>{row.weekday_label ?? HOURS_DAYS[index]}</span>
          <span className="text-right">{row.is_closed ? 'Closed' : `${formatTime(row.opens_at)}–${formatTime(row.closes_at)}`}</span>
        </li>
      ))}
    </ul>
  )
}

function FooterColumn({ title, children }) {
  return (
    <section className="min-w-0">
      <h2 className="label text-ink-faint">{title}</h2>
      {children}
    </section>
  )
}

function WordmarkLetter({ letter, index, registerTarget, progress, touch, reduceMotion, entered }) {
  const elementRef = useRef(null)
  const pointerOpacity = useMotionValue(0.08)
  const pointerY = useMotionValue(0)
  const springOpacity = useSpring(pointerOpacity, t.spring)
  const springY = useSpring(pointerY, t.spring)
  const start = 0.05 + index * 0.09
  const scrollOpacity = useTransform(progress, [start, start + 0.12, start + 0.28], [0.08, 0.95, 0.08])

  useEffect(() => {
    registerTarget(index, { element: elementRef.current, opacity: pointerOpacity, y: pointerY })
    return () => registerTarget(index, null)
  }, [index, pointerOpacity, pointerY, registerTarget])

  return (
    <span ref={elementRef} className="footer-wordmark__mask" aria-hidden="true">
      <motion.span
        className="footer-wordmark__letter"
        style={{ opacity: reduceMotion ? 0.2 : touch ? scrollOpacity : springOpacity, y: reduceMotion ? 0 : touch ? 0 : springY }}
      >
        <motion.span
          className="inline-block"
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: '110%' }}
          animate={entered ? (reduceMotion ? { opacity: 1 } : { opacity: 1, y: '0%' }) : undefined}
          transition={{
            duration: reduceMotion ? 0.18 : 0.8,
            ease: [0.16, 1, 0.3, 1],
            delay: reduceMotion ? 0 : index * 0.06,
          }}
        >
          {letter}
        </motion.span>
      </motion.span>
    </span>
  )
}

function FooterWordmark() {
  const wrapperRef = useRef(null)
  const targets = useRef([])
  const frame = useRef(0)
  const lastPoint = useRef(null)
  const reduceMotion = useReducedMotion()
  const letters = useMemo(() => [...BRAND.name], [])
  const entered = useInView(wrapperRef, { once: true, amount: 0.01 })
  const { scrollYProgress } = useScroll({ target: wrapperRef, offset: ['start end', 'start 20%'] })
  const [touch, setTouch] = useState(false)

  const registerTarget = useCallback((index, target) => {
    targets.current[index] = target
  }, [])

  useEffect(() => {
    const query = window.matchMedia('(hover: none) and (pointer: coarse)')
    const update = () => setTouch(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    const wrapper = wrapperRef.current
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches
    if (!wrapper || !finePointer || reduceMotion) return undefined

    const applyPointer = () => {
      frame.current = 0
      const point = lastPoint.current
      for (const target of targets.current) {
        if (!target?.element) continue
        if (!point) {
          target.opacity.set(0.08)
          target.y.set(0)
          continue
        }
        const bounds = target.element.getBoundingClientRect()
        const distance = Math.hypot(point.x - (bounds.left + bounds.width / 2), point.y - (bounds.top + bounds.height / 2))
        const influence = Math.max(0, 1 - distance / 190)
        target.opacity.set(0.08 + influence * 0.87)
        target.y.set(-6 * influence)
      }
    }
    const schedule = () => {
      if (!frame.current) frame.current = window.requestAnimationFrame(applyPointer)
    }
    const onMove = (event) => {
      if (event.pointerType !== 'mouse') return
      lastPoint.current = { x: event.clientX, y: event.clientY }
      schedule()
    }
    const onLeave = () => {
      lastPoint.current = null
      schedule()
    }
    wrapper.addEventListener('pointermove', onMove)
    wrapper.addEventListener('pointerleave', onLeave)
    return () => {
      wrapper.removeEventListener('pointermove', onMove)
      wrapper.removeEventListener('pointerleave', onLeave)
      if (frame.current) window.cancelAnimationFrame(frame.current)
    }
  }, [reduceMotion])

  return (
    <div ref={wrapperRef} className="footer-wordmark" aria-hidden="true">
      <Container className="footer-wordmark__container">
        <div className="footer-wordmark__letters" aria-hidden="true">
          {letters.map((letter, index) => (
            <WordmarkLetter
              key={`${letter}-${index}`}
              letter={letter}
              index={index}
              registerTarget={registerTarget}
              progress={scrollYProgress}
              touch={touch}
              reduceMotion={reduceMotion}
              entered={entered}
            />
          ))}
        </div>
      </Container>
    </div>
  )
}

function Footer() {
  const settings = useQuery(fetchPublicSettings)
  const addressQuery = encodeURIComponent(FOOTER_CONFIG.address.replace(/^SAMPLE:\s*/, ''))
  const mapUrl = `https://maps.google.com/?q=${addressQuery}`

  return (
    <footer className="border-t border-line bg-surface-1">
      <Container className="py-10 sm:py-14">
        <div className="footer-brand-row">
          <div className="flex flex-col items-start">
            <Link to="/" aria-label={`${BRAND.name} home`} className="inline-flex min-h-touch flex-col justify-center focus-visible:outline-offset-4">
              <span className="font-display text-title tracking-label text-ink">{BRAND.name}</span>
              <span aria-hidden="true" className="mt-1 h-0.5 w-10 bg-signal" />
            </Link>
            <p className="text-small text-ink-muted">{FOOTER_COPY.line}</p>
          </div>
          <Link to="/menu" className={LINK_CLASS}>Explore the menu</Link>
        </div>

        <div className="footer-columns">
          <FooterColumn title="Visit">
            <p className="mt-3 text-small text-ink-muted">{FOOTER_CONFIG.address}</p>
            <a href={mapUrl} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>Open map</a>
            <h3 className="mt-4 text-small font-medium text-ink">Opening hours</h3>
            {settings.status === 'loading' && <p className="mt-3 text-small text-ink-muted">Loading hours…</p>}
            {settings.status === 'error' && (
              <div className="mt-3 text-small text-ink-muted">
                <p>Hours could not be loaded.</p>
                <button type="button" onClick={settings.retry} className={`${LINK_CLASS} underline underline-offset-4`}>Try again</button>
              </div>
            )}
            {settings.status === 'success' && <OpeningHours rows={settings.data.opening_hours} />}
          </FooterColumn>

          <FooterColumn title="Order">
            <ul className="mt-1">
              <li><Link to="/menu" className={LINK_CLASS}>Menu</Link></li>
              <li><Link to="/cart" className={LINK_CLASS}>Cart</Link></li>
              <li><Link to="/orders" className={LINK_CLASS}>Track an order</Link></li>
              <li><Link to="/orders" className={LINK_CLASS}>My orders</Link></li>
            </ul>
          </FooterColumn>

          <FooterColumn title="Reserve">
            <ul className="mt-1">
              <li><Link to="/reservations/new" className={LINK_CLASS}>Book a table</Link></li>
              <li><Link to="/reservations" className={LINK_CLASS}>My reservations</Link></li>
            </ul>
          </FooterColumn>

          <FooterColumn title="Contact">
            {settings.status === 'success' && settings.data.contact_phone && (
              <a href={`tel:${settings.data.contact_phone.replace(/[^\d+]/g, '')}`} className={`${LINK_CLASS} mt-1`}>{settings.data.contact_phone}</a>
            )}
            {settings.status !== 'success' && <p className="mt-3 text-small text-ink-muted">Phone unavailable</p>}
            {FOOTER_CONFIG.email.href && <a href={FOOTER_CONFIG.email.href} className={LINK_CLASS}>{FOOTER_CONFIG.email.label}</a>}
            {SOCIAL_LINKS.map((social) => (
              <a key={social.label} href={social.href} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>{social.label}</a>
            ))}
          </FooterColumn>
        </div>

        <div className="footer-bottom">
          <p className="text-micro text-ink-faint">© 2026 VESPER. Lahore, Pakistan.</p>
          <a href="#top" className={LINK_CLASS}>Back to top</a>
        </div>
      </Container>
      <FooterWordmark />
    </footer>
  )
}

export { Footer }
