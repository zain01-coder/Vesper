import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client.js'
import { useAuth } from '../auth/useAuth.js'

const initialDraft = { username: '', email: '', password: '', role: 'kitchen' }
const inputClass = 'min-h-touch border border-line bg-surface-1 px-3 text-small text-ink'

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
  return <section>
    <h1>Staff</h1>
    <div className="my-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <input aria-label="Search username or email" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search username or email" className={inputClass} />
      <select aria-label="Filter staff by role" value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} className={inputClass}><option value="">All staff roles</option><option value="kitchen">Kitchen</option><option value="manager">Manager</option><option value="admin">Admin</option></select>
      <select aria-label="Filter staff by active status" value={activeFilter} onChange={(event) => setActiveFilter(event.target.value)} className={inputClass}><option value="">Active and inactive</option><option value="true">Active</option><option value="false">Inactive</option></select>
      <button className="min-h-touch bg-signal px-4 font-semibold text-signal-ink" onClick={() => setDialog(true)}>Create staff</button>
    </div>
    {error && <p role="alert" className="mb-4 border-l-2 border-danger pl-3">{error}</p>}
    {status === 'loading' && <p role="status">Loading staff…</p>}
    {status === 'success' && users.length === 0 && <p>No staff accounts match these filters.</p>}
    {users.length > 0 && <ul className="divide-y divide-line border-y border-line">
      {users.map((staffUser) => {
        const ownAccount = staffUser.id === currentUser?.id
        const lastActiveAdmin = staffUser.role === 'admin' && staffUser.is_active && activeAdminCount === 1
        const roleDisabled = ownAccount || lastActiveAdmin || status === 'loading'
        const activeDisabled = ownAccount || (lastActiveAdmin && staffUser.is_active) || status === 'loading'
        return <li key={staffUser.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div><strong>{staffUser.username}{ownAccount ? ' (you)' : ''}</strong><p className="text-small text-ink-muted">{staffUser.email} · {staffUser.role} · {staffUser.is_active ? 'Active' : 'Inactive'}</p></div>
          <div className="flex flex-wrap gap-2">
            <select aria-label={`Role for ${staffUser.username}`} value={staffUser.role} disabled={roleDisabled} onChange={(event) => change(staffUser, { role: event.target.value })} className={inputClass}><option value="kitchen">Kitchen</option><option value="manager">Manager</option><option value="admin">Admin</option></select>
            <button disabled={activeDisabled} title={ownAccount ? 'You cannot deactivate your own account.' : lastActiveAdmin && staffUser.is_active ? 'The last active admin cannot be deactivated.' : undefined} onClick={() => window.confirm(`${staffUser.is_active ? 'Deactivate' : 'Activate'} ${staffUser.username}?`) && change(staffUser, { is_active: !staffUser.is_active })} className="min-h-touch border border-line px-3 disabled:opacity-50">{staffUser.is_active ? 'Deactivate' : 'Activate'}</button>
          </div>
        </li>
      })}
    </ul>}
    {dialog && <div role="dialog" aria-modal="true" aria-labelledby="create-staff-title" className="fixed inset-0 z-50 grid place-items-center bg-dialog-backdrop p-4">
      <form onSubmit={create} className="w-full max-w-lg space-y-4 border border-line bg-base p-6">
        <h2 id="create-staff-title" className="text-title">Create staff account</h2>
        {error && <p role="alert">{error}</p>}
        {Object.entries({ username: 'Username', email: 'Email', password: 'Password' }).map(([key, label]) => <label key={key} className="block text-small">{label}<input autoFocus={key === 'username'} required type={key === 'password' ? 'password' : key === 'email' ? 'email' : 'text'} autoComplete={key === 'password' ? 'new-password' : undefined} value={draft[key]} onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} className="mt-1 min-h-touch w-full border border-line bg-surface-1 px-3" /></label>)}
        <label className="block text-small">Role<select value={draft.role} onChange={(event) => setDraft({ ...draft, role: event.target.value })} className="ml-3 min-h-touch border border-line bg-surface-1 px-3"><option value="kitchen">Kitchen</option><option value="manager">Manager</option></select></label>
        <div className="flex justify-end gap-3"><button type="button" className="min-h-touch underline" onClick={() => setDialog(false)}>Cancel</button><button disabled={saving} className="min-h-touch bg-signal px-4 font-semibold text-signal-ink">{saving ? 'Creating…' : 'Create'}</button></div>
      </form>
    </div>}
  </section>
}
