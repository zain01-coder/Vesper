import { Link } from 'react-router'

import { BRAND, FOOTER_COPY } from '../../content/placeholderCopy.js'
import { Container } from '../ui/Container.jsx'

const LINK =
  'inline-flex min-h-touch items-center text-small text-ink-muted transition-colors duration-(--duration-micro) ease-state hover:text-ink'

export function Footer() {
  return (
    <footer className="border-t border-line bg-surface-1">
      <Container className="grid gap-10 py-14 md:grid-cols-[2fr_1fr_1fr_1fr]">
        <div>
          <p className="font-display text-title tracking-label text-ink">{BRAND.name}</p>
          <p className="mt-2 text-small text-ink-muted">{FOOTER_COPY.line}</p>
        </div>
        <div>
          <h2 className="label text-ink-faint">{FOOTER_COPY.hoursLabel}</h2>
          <p className="mt-3 text-small text-ink-muted">{FOOTER_COPY.hours}</p>
        </div>
        <div>
          <h2 className="label text-ink-faint">{FOOTER_COPY.addressLabel}</h2>
          <p className="mt-3 text-small text-ink-muted">{FOOTER_COPY.address}</p>
        </div>
        <nav aria-label="Footer">
          <h2 className="label text-ink-faint">Explore</h2>
          <ul className="mt-1">
            <li>
              <Link to="/menu" className={LINK}>
                Menu
              </Link>
            </li>
            <li>
              <Link to="/#reservations" className={LINK}>
                Reservations
              </Link>
            </li>
          </ul>
        </nav>
      </Container>
    </footer>
  )
}
