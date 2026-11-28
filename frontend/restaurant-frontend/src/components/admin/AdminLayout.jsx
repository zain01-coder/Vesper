import { NavLink, Outlet } from 'react-router'
import { useAuth } from '../../auth/useAuth.js'

const links = [
  { label: 'Dashboard', disabled: true }, { label: 'Orders', disabled: true },
  { label: 'Menu', to: '/admin/menu' }, { label: 'Reports', to: '/admin/reports' }, { label: 'Staff', disabled: true }, { label: 'Settings', disabled: true },
]

export function AdminLayout() {
  const { user, logout } = useAuth()
  const navClass = ({ isActive }) => `flex min-h-touch items-center border-l-2 px-4 text-small ${isActive ? 'border-signal bg-surface-2 text-ink' : 'border-transparent text-ink-muted hover:bg-surface-2 hover:text-ink'}`
  return <div className="min-h-svh bg-base text-ink md:grid md:grid-cols-[14rem_1fr]">
    <aside className="border-b border-line bg-surface-1 md:min-h-svh md:border-b-0 md:border-r">
      <div className="flex items-center justify-between p-5"><a className="font-display text-title" href="/">VESPER</a><a className="text-small text-ink-muted underline md:hidden" href="/">Storefront</a></div>
      <nav aria-label="Admin navigation" className="grid grid-cols-3 sm:grid-cols-6 md:block">{links.map((link) => link.disabled
        ? <span key={link.label} aria-disabled="true" title="Coming soon" className="px-2 py-3 text-center text-micro text-ink-faint md:block md:px-4 md:text-left">{link.label}<span className="hidden md:inline"> · coming soon</span></span>
        : <NavLink key={link.label} to={link.to} end className={navClass}>{link.label}</NavLink>)}</nav>
    </aside>
    <div className="min-w-0"><header className="flex min-h-touch items-center justify-between gap-4 border-b border-line px-gutter py-3"><div><p className="text-small font-semibold">{user?.username}</p><p className="label text-ink-faint">{user?.role}</p></div><button type="button" onClick={logout} className="min-h-touch px-3 text-small text-ink-muted underline">Sign out</button></header><main className="mx-auto max-w-page px-gutter py-8"><Outlet /></main></div>
  </div>
}
