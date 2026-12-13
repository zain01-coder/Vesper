import { Link, NavLink } from 'react-router'

import { useAuth } from '../../auth/useAuth.js'
import { useCart } from '../../cart/useCart.js'
import { BRAND } from '../../content/placeholderCopy.js'
import { AccountMenu } from './AccountMenu.jsx'

const LINK =
  'link-wipe inline-flex min-h-touch items-center rounded-control px-3 text-small font-medium text-ink-muted ' +
  'transition-colors duration-(--duration-micro) ease-state hover:text-ink aria-[current=page]:text-ink'

/** Start time of a nav item's entrance. Home sets later times (see hero.css). */
const enterAt = (n, fallback) => ({
  '--enter-at': `var(--nav-at-${n}, ${fallback})`,
  '--enter-distance': 'calc(var(--enter-distance-s) * -1)',
})

/** Sticky customer navigation. The only glass surface in the product. */
export function NavBar() {
  const { status, user } = useAuth()
  const { count } = useCart()
  return (
    <header
      data-enter
      className="pointer-events-none sticky top-0 z-(--z-header) inset-x-0 bg-base px-gutter pt-4"
    >
      <nav
        aria-label="Main"
        className="nav-glass pointer-events-auto mx-auto flex max-w-page items-center justify-between rounded-control py-1.5 pr-1.5 pl-5"
      >
        <Link
          to="/"
          className="inline-flex min-h-touch items-center font-display text-item tracking-label text-ink"
        >
          {BRAND.name}
        </Link>
        <div className="flex items-center gap-1 sm:gap-2">
          <NavLink to="/menu" className={LINK} data-enter style={enterAt(1, '60ms')}>
            Menu
          </NavLink>
          {status === 'authenticated' && ['manager', 'admin'].includes(user?.role) && (
            <NavLink to="/admin/menu" className={`${LINK} max-sm:hidden`} data-enter style={enterAt(2, '100ms')}>
              Manage menu
            </NavLink>
          )}
          <Link
            to="/reservations/new"
            className={`${LINK} max-sm:hidden`}
            data-enter
            style={enterAt(2, '110ms')}
          >
            Reservations
          </Link>
          {/* User state. Nothing is shown while the session is being restored. */}
          {status === 'anonymous' && (
            <NavLink to="/login" className={LINK} data-enter style={enterAt(3, '160ms')}>
              Log in
            </NavLink>
          )}
          {status === 'authenticated' && (
            <AccountMenu user={user} className={LINK} data-enter style={enterAt(3, '160ms')} />
          )}
          {/* The primary action: start an order, or go to the cart once it has something in it. */}
          <Link
            to={count > 0 ? '/cart' : '/menu'}
            aria-label={count > 0 ? `Cart, ${count} ${count === 1 ? 'dish' : 'dishes'}` : undefined}
            data-enter
            style={enterAt(4, '220ms')}
            className="ml-1 inline-flex min-h-touch items-center rounded-control bg-signal px-5 text-small font-semibold text-signal-ink transition-[background-color,scale] duration-(--duration-micro) ease-state hover:bg-signal-hover active:scale-(--scale-press)"
          >
            {count > 0 ? (
              <>
                Cart
                <span key={count} className="swap-in ml-2 tabular-nums">
                  {count}
                </span>
              </>
            ) : (
              'Order'
            )}
          </Link>
        </div>
      </nav>
    </header>
  )
}
