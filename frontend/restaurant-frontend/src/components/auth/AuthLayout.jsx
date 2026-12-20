import { Link } from 'react-router'

import { Container } from '../ui/Container.jsx'
import { PhotoFrame } from '../ui/PhotoFrame.jsx'

/**
 * Split layout shared by Login and Register: a calm form panel beside a
 * layered visual panel. Below the lg breakpoint only the form is shown.
 * Product-tier motion: one short fade for the page, nothing staggered.
 */
export function AuthLayout({ eyebrow, title, intro, visualLine, photo, switchTo, children }) {
  return (
    <Container as="section" className="swap-in grid min-h-svh lg:grid-cols-12">
      <div className="flex flex-col justify-center py-12 lg:col-[1/6] lg:py-16">
        <div className="w-full max-w-md">
          <p className="label text-ink-muted">{eyebrow}</p>
          <h1 className="mt-4 font-display text-heading tracking-tight text-ink">{title}</h1>
          <p className="mt-4 text-lead text-ink-muted">{intro}</p>
          <div className="mt-10">{children}</div>
          {/* The way across to the other form. A full-height target, not a bare text link. */}
          <p className="mt-8 flex flex-wrap items-center gap-x-2 border-t border-line pt-4 text-small text-ink-muted">
            {switchTo.prompt}
            <Link
              to={switchTo.to}
              state={switchTo.state}
              className="inline-flex min-h-touch items-center font-semibold text-ink underline underline-offset-4 hover:text-signal"
            >
              {switchTo.action}
            </Link>
          </p>
        </div>
      </div>

      {/* Decorative: a photo (or labelled slot) on a back plate, with type crossing its edge. */}
      <aside aria-hidden="true" className="relative hidden py-16 lg:col-[7/13] lg:block">
        <div className="relative h-full min-h-96">
          <div className="absolute inset-0 translate-x-(--plate-offset) -translate-y-(--plate-offset) rounded-frame border border-line bg-surface-1" />
          {photo ? (
            <div className="relative size-full overflow-hidden rounded-frame shadow-lift">
              <PhotoFrame
                src={photo.src}
                width={photo.width}
                height={photo.height}
                subject=""
                className="size-full"
                style={{ objectPosition: photo.position ?? 'center' }}
              />
              {/* Darkens the lower edge so the headline crossing it stays legible. */}
              <div className="auth-photo-scrim absolute inset-0" />
            </div>
          ) : (
            <PhotoFrame
              labels="top"
              subject="The dining room at dusk"
              shot="Tall interior, tables set, low light, no guests facing camera. 4:5 crop."
              className="relative size-full shadow-lift"
            />
          )}
          <p className="absolute bottom-10 -left-10 max-w-sm font-display text-heading tracking-tight text-ink">
            {visualLine}
          </p>
        </div>
      </aside>
    </Container>
  )
}
