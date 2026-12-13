import { fetchMenuPreview } from '../api/menu.js'
import { AddToCartButton } from '../components/cart/AddToCartButton.jsx'
import { Hero } from '../components/home/Hero.jsx'
import { Button } from '../components/ui/Button.jsx'
import { Container } from '../components/ui/Container.jsx'
import { PhotoFrame } from '../components/ui/PhotoFrame.jsx'
import { QueryError } from '../components/ui/QueryError.jsx'
import { Surface } from '../components/ui/Surface.jsx'
import { TiltCard } from '../components/ui/TiltCard.jsx'
import { HOME_COPY } from '../content/placeholderCopy.js'
import { useQuery } from '../hooks/useQuery.js'
import { formatPrice } from '../lib/format.js'

const HIGHLIGHT_COUNT = 4

function HighlightsSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Loading tonight&apos;s highlights</span>
      <div className="skeleton aspect-16/9" />
      {Array.from({ length: HIGHLIGHT_COUNT - 1 }, (_, index) => (
        <div key={index} className="flex gap-4 border-b border-line py-6">
          <div className="skeleton h-5 w-2/5" />
          <div className="skeleton ml-auto h-5 w-16" />
        </div>
      ))}
    </div>
  )
}

function HighlightsList({ items }) {
  const [feature, ...rest] = items
  const featurePhoto =
    feature.image_url ||
    (feature.name.startsWith('DEV SAMPLE')
      ? '/images/pexels-jack-baghel-2199968-20371525.jpg'
      : null)
  const featurePhotoSubject = feature.image_url
    ? feature.name
    : 'Grilled chicken with lemon, onion, herbs and chutney'
  return (
    <div className="swap-in">
      <article>
        <TiltCard>
          {featurePhoto ? <PhotoFrame
            subject={featurePhotoSubject}
            shot="Overhead or 45 degree, same dark grade as the hero. 16:9 crop."
            src={featurePhoto}
            width={feature.image_url ? 1600 : 6336}
            height={feature.image_url ? 900 : 9504}
            loading="lazy"
            className="aspect-16/9 w-full"
          /> : <div role="img" aria-label={`${feature.name}, no photo available`} className="flex aspect-16/9 items-center justify-center border border-line bg-surface-1"><span className="font-display text-title text-ink-muted">{feature.name}</span></div>}
        </TiltCard>
        <div className="flex items-baseline gap-4 pt-5">
          <span className="text-small text-ink-faint tabular-nums">01</span>
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-title text-ink">{feature.name}</h3>
            <p className="mt-2 max-w-prose text-small text-ink-muted">{feature.description}</p>
            <AddToCartButton item={feature} className="mt-4" />
          </div>
          <p className="text-item font-medium text-ink tabular-nums">
            {formatPrice(feature.price)}
          </p>
        </div>
      </article>
      <ol start={2} className="mt-8 border-t border-line">
        {rest.map((item, index) => (
          <li key={item.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-3 border-b border-line py-5">
            <span className="text-small text-ink-faint tabular-nums">
              {String(index + 2).padStart(2, '0')}
            </span>
            <h3 className="text-item font-semibold text-ink">{item.name}</h3>
            <span className="leader" aria-hidden="true" />
            <p className="text-item text-ink tabular-nums">{formatPrice(item.price)}</p>
            <AddToCartButton item={item} align="end" className="w-full" />
          </li>
        ))}
      </ol>
    </div>
  )
}

function Highlights() {
  const copy = HOME_COPY.highlights
  const { status, data, error, retry } = useQuery(fetchMenuPreview)
  const items =
    status === 'success' ? data.filter((item) => item.is_available).slice(0, HIGHLIGHT_COUNT) : []

  return (
    <section aria-labelledby="highlights-heading" className="py-section">
      <Container>
        <hr className="section-rule" />
        <div className="grid gap-10 pt-10 lg:grid-cols-12 lg:gap-0">
          <div className="lg:col-[1/5]">
            <p className="label text-ink-muted">{copy.eyebrow}</p>
            <h2 id="highlights-heading" className="mt-4 font-display text-heading text-ink">
              {copy.heading}
            </h2>
            <p className="mt-5 max-w-prose text-lead text-ink-muted">{copy.body}</p>
            <Button to="/menu" variant="ghost" className="mt-8">
              {copy.action}
            </Button>
          </div>
          <div className="lg:col-[6/13]">
            {status === 'loading' && <HighlightsSkeleton />}
            {status === 'error' && (
              <QueryError
                title="Tonight's highlights could not be loaded."
                error={error}
                onRetry={retry}
              />
            )}
            {status === 'success' && items.length === 0 && (
              <Surface className="p-6">
                <p className="text-item text-ink-muted">{copy.empty}</p>
              </Surface>
            )}
            {status === 'success' && items.length > 0 && <HighlightsList items={items} />}
          </div>
        </div>
      </Container>
    </section>
  )
}

function Reservations() {
  const copy = HOME_COPY.reservations
  return (
    <section
      id="reservations"
      aria-labelledby="reservations-heading"
      className="scroll-mt-[var(--nav-h)] pb-section"
    >
      <Container>
        <Surface className="grid lg:grid-cols-12">
          <div className="p-6 md:p-10 lg:col-[1/8] lg:p-14">
            <p className="flex flex-wrap items-center gap-3">
              <span className="label text-ink-muted">{copy.eyebrow}</span>
              <span className="label rounded-pill border border-signal px-3 py-1 text-signal">
                {copy.status}
              </span>
            </p>
            <h2 id="reservations-heading" className="mt-5 font-display text-heading text-ink">
              {copy.heading}
            </h2>
            <p className="mt-5 max-w-prose text-lead text-ink-muted">{copy.body}</p>
            <Button to="/reservations/new" className="mt-8">
              {copy.action}
            </Button>
          </div>
          <div className="m-6 mt-0 aspect-4/3 overflow-hidden rounded-frame md:m-10 md:mt-0 lg:col-[8/13] lg:m-3 lg:aspect-auto">
            <PhotoFrame
              subject="A warmly lit dining room with tables set for dinner"
              shot="Warmly lit restaurant interior, tables set for dinner."
              src="/images/pexels-hernan-santarelli-4166599-11794317.jpg"
              width={2073}
              height={3110}
              loading="lazy"
              className="size-full"
            />
          </div>
        </Surface>
      </Container>
    </section>
  )
}

export default function Home() {
  return (
    <>
      <Hero />
      <Highlights />
      <Reservations />
    </>
  )
}
