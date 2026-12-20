import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client.js'
import { useAuth } from '../auth/useAuth.js'
import { AdminDialog } from '../components/admin/AdminDialog.jsx'
import { PageHeader } from '../components/admin/PageHeader.jsx'
import { StatusTag } from '../components/admin/StatusTag.jsx'
import { Button } from '../components/ui/Button.jsx'

const initialDraft = { username: '', email: '', password: '', role: 'kitchen' }
const ROLE_LABELS = { kitchen: 'Kitchen', manager: 'Manager', admin: 'Admin' }

export default function AdminStaff() {
  const { user: currentUser } = useAuth()
  const [users, setUsers] = useState([])
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [activeFilter, setActiveFilter] = useState('')
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [dialog, setDialog] = useState(false)
  const [saving, setSaving] = useState(false)
  const [draft, setDraft] = useState(initialDraft)

  const load = useCallback(async () => {
    setStatus('loading')
    try {
      const data = await api.get('/auth/staff/', { params: { search, role: roleFilter, active: activeFilter } })
      setUsers(data.results)
      setError('')
      setStatus('success')
    } catch (cause) { setError(cause.message); setStatus('error') }
  }, [activeFilter, roleFilter, search])

  useEffect(() => {
    let active = true
    api.get('/auth/staff/', { params: { search, role: roleFilter, active: activeFilter } })
      .then((data) => { if (active) { setUsers(data.results); setError(''); setStatus('success') } })
      .catch((cause) => { if (active) { setError(cause.message); setStatus('error') } })
    return () => { active = false }
  }, [activeFilter, roleFilter, search])

  const create = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      await api.post('/auth/staff/', draft)
      setDialog(false)
      setDraft(initialDraft)
      await load()
    } catch (cause) { setError(cause.message) }
    finally { setSaving(false) }
  }

  const change = async (staffUser, body) => {
    setError('')
    try { await api.patch(`/auth/staff/${staffUser.id}/`, body); await load() }
    catch (cause) { setError(cause.message) }
  }

  const activeAdminCount = users.filter((item) => item.role === 'admin' && item.is_active).length
  return <section aria-labelledby="staff-title">
    <PageHeader id="staff-title" title="Staff" description="Kitchen, manager and admin accounts. You cannot change your own role or deactivate the last active admin."><Button onClick={() => { setError(''); setDialog(true) }}>Create staff</Button></PageHeader>
    <fieldset className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <legend className="sr-only">Filter staff</legend>
      <label className="operator-field col-span-2">Search<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Username or email" className="operator-control" /></label>
      <label className="operator-field">Role<select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} className="operator-control"><option value="">All staff roles</option><option value="kitchen">Kitchen</option><option value="manager">Manager</option><option value="admin">Admin</option></select></label>
      <label className="operator-field">Account status<select value={activeFilter} onChange={(event) => setActiveFilter(event.target.value)} className="operator-control"><option value="">Active and inactive</option><option value="true">Active</option><option value="false">Inactive</option></select></label>
    </fieldset>
    {error && !dialog && <p role="alert" className="operator-notice mt-6" data-tone="danger">{error}</p>}
    {status === 'loading' && users.length === 0 && <p role="status" className="py-12 text-small text-ink-muted">Loading staff…</p>}
    {status === 'success' && users.length === 0 && <p role="status" className="mt-8 border-y border-line py-8 text-small text-ink-muted">No staff accounts match these filters.</p>}
    {users.length > 0 && <ul className="mt-8 divide-y divide-line border-y border-line-strong">
      {users.map((staffUser) => {
        const ownAccount = staffUser.id === currentUser?.id
        const lastActiveAdmin = staffUser.role === 'admin' && staffUser.is_active && activeAdminCount === 1
        const roleDisabled = ownAccount || lastActiveAdmin || status === 'loading'
        const activeDisabled = ownAccount || (lastActiveAdmin && staffUser.is_active) || status === 'loading'
        return <li key={staffUser.id} className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1"><strong className="break-all">{staffUser.username}</strong>{ownAccount && <span className="text-small text-ink-muted">You</span>}<StatusTag>{ROLE_LABELS[staffUser.role] ?? staffUser.role}</StatusTag>{!staffUser.is_active && <StatusTag tone="muted">Inactive</StatusTag>}</p>
            <p className="mt-1 break-all text-small text-ink-muted">{staffUser.email}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor={`role-${staffUser.id}`}>Role for {staffUser.username}</label>
            <select id={`role-${staffUser.id}`} value={staffUser.role} disabled={roleDisabled} onChange={(event) => change(staffUser, { role: event.target.value })} className="operator-control w-36"><option value="kitchen">Kitchen</option><option value="manager">Manager</option><option value="admin">Admin</option></select>
            <Button variant={staffUser.is_active ? 'danger' : 'ghost'} size="sm" disabled={activeDisabled} title={ownAccount ? 'You cannot deactivate your own account.' : lastActiveAdmin && staffUser.is_active ? 'The last active admin cannot be deactivated.' : undefined} onClick={() => window.confirm(`${staffUser.is_active ? 'Deactivate' : 'Activate'} ${staffUser.username}?`) && change(staffUser, { is_active: !staffUser.is_active })} className="w-28">{staffUser.is_active ? 'Deactivate' : 'Activate'}</Button>
          </div>
        </li>
      })}
    </ul>}
    {dialog && <AdminDialog open onClose={() => setDialog(false)} title="Create staff account" labelledBy="create-staff-title">
      <form onSubmit={create} className="grid gap-5">
        {error && <p role="alert" className="operator-notice" data-tone="danger">{error}</p>}
        {Object.entries({ username: 'Username', email: 'Email', password: 'Password' }).map(([key, label]) => <label key={key} className="operator-field">{label}<input autoFocus={key === 'username'} required type={key === 'password' ? 'password' : key === 'email' ? 'email' : 'text'} autoComplete={key === 'password' ? 'new-password' : undefined} value={draft[key]} onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} className="operator-control" /></label>)}
        <label className="operator-field">Role<select value={draft.role} onChange={(event) => setDraft({ ...draft, role: event.target.value })} className="operator-control"><option value="kitchen">Kitchen</option><option value="manager">Manager</option></select></label>
        <div className="flex flex-wrap gap-3 border-t border-line pt-5"><Button type="submit" disabled={saving}>{saving ? 'Creating…' : 'Create account'}</Button><Button variant="ghost" onClick={() => setDialog(false)}>Cancel</Button></div>
      </form>
    </AdminDialog>}
  </section>
}
