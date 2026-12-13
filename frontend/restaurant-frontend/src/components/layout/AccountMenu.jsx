import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'

import { useAuth } from '../../auth/useAuth.js'
import { Surface } from '../ui/Surface.jsx'

const ITEM =
  'flex min-h-touch w-full items-center rounded-control px-3 text-left text-small font-medium text-ink-muted ' +
  'transition-colors duration-(--duration-micro) ease-state hover:bg-surface-2 hover:text-ink'

/**
 * The nav's account control when signed in: a disclosure button that opens a
 * small menu. Closes on Escape (focus returns to the button), on a click
 * outside, and when focus leaves it.
 */
export function AccountMenu({ user, className, ...rest }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const buttonRef = useRef(null)
  const { logout } = useAuth()

  useEffect(() => {
    if (!open) return undefined
    const onPointerDown = (event) => {
      if (!rootRef.current.contains(event.target)) setOpen(false)
    }
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      buttonRef.current.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div
      ref={rootRef}
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
      {...rest}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls="account-menu"
        onClick={() => setOpen((value) => !value)}
        className={className}
      >
        <span className="sr-only">Account: </span>
        <span className="max-w-28 truncate">{user.first_name || user.username}</span>
      </button>
      {open && (
        <Surface
          level={3}
          id="account-menu"
          className="swap-in absolute top-full right-0 mt-3 min-w-52 p-1.5 shadow-float"
        >
          <p className="truncate px-3 pt-2 pb-1 text-micro text-ink-faint">
            Signed in as {user.username}
          </p>
          {['manager', 'admin'].includes(user.role) && (
            <Link to="/admin/menu" className={ITEM} onClick={() => setOpen(false)}>
              Manage menu
            </Link>
          )}
          <Link to="/orders" className={ITEM} onClick={() => setOpen(false)}>
            Orders
          </Link>
          {user.role === 'customer' && (
            <Link to="/reservations" className={ITEM} onClick={() => setOpen(false)}>
              My reservations
            </Link>
          )}
          <Link to="/account" className={ITEM} onClick={() => setOpen(false)}>
            Account
          </Link>
          <button
            type="button"
            className={ITEM}
            onClick={() => {
              setOpen(false)
              logout()
            }}
          >
            Log out
          </button>
        </Surface>
      )}
    </div>
  )
}
