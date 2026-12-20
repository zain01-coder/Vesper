import { Navigate, NavLink, Outlet, useLocation } from 'react-router'
import { useAuth } from '../../auth/useAuth.js'
import { Button } from '../ui/Button.jsx'

const links = [
  { label: 'Kitchen', to: '/admin/kitchen', roles: ['kitchen', 'admin'] },
  { label: 'Dashboard', to: '/admin', roles: ['manager', 'admin'] },
  { label: 'Orders', to: '/admin/orders', roles: ['manager', 'admin'] },
  { label: 'Menu', to: '/admin/menu', roles: ['manager', 'admin'] },
  { label: 'Reservations', to: '/admin/reservations', roles: ['admin'] },
  { label: 'Tables', to: '/admin/tables', roles: ['admin'] },
  { label: 'Reports', to: '/admin/reports', roles: ['manager', 'admin'] },
  { label: 'Staff', to: '/admin/staff', roles: ['admin'] },
  { label: 'Settings', to: '/admin/settings', roles: ['admin'] },
]

export function AdminLayout() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const path = location.pathname
  const pageKey = path.startsWith('/admin/menu') ? 'MENU'
    : path.startsWith('/admin/reservations') ? 'RESERVATIONS'
      : path.startsWith('/admin/tables') ? 'TABLES'
        : path.startsWith('/admin/reports') ? 'REPORTS'
          : path.startsWith('/admin/staff') ? 'STAFF'
            : path.startsWith('/admin/settings') ? 'SETTINGS'
              : path.startsWith('/admin/orders') ? 'ORDERS'
                : path.startsWith('/admin/kitchen') ? 'KITCHEN' : 'DASHBOARD'
  const pageLabel = pageKey === 'KITCHEN' ? 'KITCHEN' : `ADMIN / ${pageKey}`
  if (user?.role === 'kitchen' && path !== '/admin/kitchen') return <Navigate to="/admin/kitchen" replace />
  if (user?.role === 'manager' && ['/admin/reservations', '/admin/tables', '/admin/settings', '/admin/staff'].some((part) => path.startsWith(part))) return <Navigate to="/admin/orders" replace />
  const navClass = ({ isActive }) => `flex min-h-touch items-center border-l-2 px-4 text-small transition-colors duration-(--duration-micro) ease-state ${isActive ? 'border-signal bg-surface-2 font-semibold text-ink' : 'border-transparent text-ink-muted hover:bg-surface-2 hover:text-ink'}`
  return <div className="min-h-svh bg-base text-ink md:grid md:grid-cols-[14rem_1fr]">
    <aside className="border-b border-line bg-surface-1 md:sticky md:top-0 md:h-svh md:overflow-y-auto md:border-b-0 md:border-r">
      <div className="flex items-center justify-between px-5 py-4 md:py-5"><a className="font-display text-title" href="/">VESPER</a><span className="label text-ink-faint">Staff</span></div>
      <nav aria-label="Admin navigation" className="grid grid-cols-3 sm:grid-cols-4 md:block md:pb-6">{links.filter((link) => link.roles.includes(user?.role)).map((link) => <NavLink key={link.label} to={link.to} end={link.to === '/admin'} className={navClass}>{link.label}</NavLink>)}</nav>
    </aside>
    <div className="min-w-0">
      <header className="flex min-h-touch flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-gutter py-3">
        <div className="min-w-0"><p className="truncate text-small font-semibold">{user?.username}</p><p className="label text-ink-faint">{user?.role}</p></div>
        <div className="flex items-center gap-2"><Button variant="ghost" size="sm" to="/">Storefront</Button><Button variant="ghost" size="sm" onClick={logout}>Sign out</Button></div>
      </header>
      <main className="operator-main mx-auto max-w-page px-gutter pt-8 pb-16"><p className="operator-page-label">{pageLabel}</p><Outlet /></main>
    </div>
  </div>
}
