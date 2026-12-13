import { useSearchParams } from 'react-router'

import { fetchMenu } from '../api/menu.js'
import { AddToCartButton } from '../components/cart/AddToCartButton.jsx'
import { Container } from '../components/ui/Container.jsx'
import { QueryError } from '../components/ui/QueryError.jsx'
import { Surface } from '../components/ui/Surface.jsx'
import { MENU_COPY } from '../content/placeholderCopy.js'
import { useQuery } from '../hooks/useQuery.js'
import { formatPrice, formatTag } from '../lib/format.js'

const CHIP =
  'inline-flex min-h-touch shrink-0 items-center rounded-pill border border-line-strong px-5 text-small font-medium text-ink-muted ' +
  'transition-colors duration-(--duration-micro) ease-state hover:border-ink hover:text-ink ' +
  'aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-base aria-pressed:font-semibold'

function CategoryChips({ categories, active, onSelect }) {
  return (
    <div
      role="group"
      aria-label="Filter the menu by category"
      className="-mx-gutter flex gap-2 overflow-x-auto px-gutter py-3 [scrollbar-width:none]"
    >
      <button type="button" className={CHIP} aria-pressed={active === ''} onClick={() => onSelect('')}>
        All
      </button>
      {categories.map((category) => (
        <button
          key={category.id}
          type="button"
          className={CHIP}
          aria-pressed={active === category.slug}
          onClick={() => onSelect(category.slug)}
        >
          {category.name}
        </button>
      ))}
    </div>
  )
}

function MenuRow({ item }) {
  const tone = item.is_available ? 'text-ink' : 'text-ink-faint'
  return (
    <li className="border-b border-line py-5 last:border-b-0">
      {item.image_url ? <img src={item.image_url} alt={item.name} width="640" height="480" loading="lazy" className="photo-grade mb-4 aspect-4/3 w-full rounded-frame object-cover sm:max-w-56" /> : <div role="img" aria-label={`${item.name}, no photo available`} className="mb-4 flex aspect-4/3 w-full items-center justify-center rounded-frame border border-line bg-surface-1 sm:max-w-56"><span className="font-display text-title text-ink-muted">{item.name}</span></div>}
      <div className="flex items-baseline gap-3">
        <h3 className={`text-item font-semibold ${tone}`}>{item.name}</h3>
        <span className="leader" aria-hidden="true" />
        <p className={`text-item tabular-nums ${tone}`}>{formatPrice(item.price)}</p>
      </div>
      {!item.is_available && (
        <p className="label mt-2 inline-block rounded-pill border border-line-strong px-3 py-1 text-ink">
          {MENU_COPY.soldOut}
        </p>
      )}
      {item.description && (
        <p className="mt-2 max-w-prose text-small text-ink-muted">{item.description}</p>
      )}
      {item.tags.length > 0 && (
        <ul aria-label="Dietary notes" className="label mt-3 flex flex-wrap gap-x-4 gap-y-1 text-ink-faint">
          {item.tags.map((tag) => (
            <li key={tag}>{formatTag(tag)}</li>
          ))}
        </ul>
      )}
      {item.is_available && <AddToCartButton item={item} className="mt-4" />}
    </li>
  )
}

function MenuSection({ category, items }) {
  const headingId = `category-${category.slug}`
  return (
    <section
      aria-labelledby={headingId}
      className="grid gap-x-10 gap-y-6 border-t border-line-strong pt-8 pb-8 lg:grid-cols-12"
    >
      <header className="lg:col-[1/5]">
        <h2 id={headingId} className="font-display text-title text-ink">
          {category.name}
        </h2>
        {category.description && (
          <p className="mt-2 text-small text-ink-muted">{category.description}</p>
        )}
      </header>
      {items.length > 0 ? (
        <ul className="-mt-5 lg:col-[5/13]">
          {items.map((item) => (
            <MenuRow key={item.id} item={item} />
          ))}
        </ul>
      ) : (
        <p className="text-small text-ink-muted lg:col-[5/13]">{MENU_COPY.emptyCategory}</p>
      )}
    </section>
  )
}

function MenuSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Loading the menu</span>
      <div className="flex gap-2 py-3">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="skeleton h-touch w-24 rounded-pill" />
        ))}
      </div>
      <div className="mt-6 border-t border-line-strong pt-8">
        <div className="skeleton h-8 w-40" />
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="flex gap-4 border-b border-line py-6">
            <div className="skeleton h-5 w-2/5" />
            <div className="skeleton ml-auto h-5 w-16" />
          </div>
        ))}
      </div>
    </div>
  )
}

function MenuContent({ categories, items }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const requested = searchParams.get('category') ?? ''
  const active = categories.some((category) => category.slug === requested) ? requested : ''

  const select = (slug) => setSearchParams(slug ? { category: slug } : {}, { replace: true })

  if (items.length === 0) {
    return (
      <Surface className="mt-6 p-6">
        <p className="text-item text-ink-muted">{MENU_COPY.empty}</p>
      </Surface>
    )
  }

  const sections = categories
    .filter((category) => (active ? category.slug === active : true))
    .map((category) => ({
      category,
      items: items.filter((item) => item.category === category.id),
    }))
    .filter((section) => active || section.items.length > 0)

  return (
    <>
      <div className="sticky top-[var(--nav-h)] z-(--z-sticky-page) -mx-gutter bg-base px-gutter">
        <CategoryChips categories={categories} active={active} onSelect={select} />
      </div>
      <div key={active} className="swap-in mt-4">
        {sections.map((section) => (
          <MenuSection key={section.category.id} {...section} />
        ))}
      </div>
    </>
  )
}

export default function Menu() {
  const { status, data, error, retry } = useQuery(fetchMenu)

  return (
    // min-h-svh keeps the footer below the fold while loading, so it cannot jump
    // when the skeleton is replaced by content or by an error.
    <Container className="min-h-svh pb-section">
      <header className="pt-12 pb-6 md:pt-20">
        <h1 className="font-display text-heading text-ink">{MENU_COPY.heading}</h1>
        <p className="mt-4 max-w-prose text-lead text-ink-muted">{MENU_COPY.body}</p>
      </header>
      {status === 'loading' && <MenuSkeleton />}
      {status === 'error' && (
        <QueryError title="The menu could not be loaded." error={error} onRetry={retry} />
      )}
      {status === 'success' && <MenuContent categories={data.categories} items={data.items} />}
    </Container>
  )
}
