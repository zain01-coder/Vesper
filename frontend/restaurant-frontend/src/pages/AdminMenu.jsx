import { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { adminMenu } from '../api/adminMenu.js'
import { Button } from '../components/ui/Button.jsx'
import { Surface } from '../components/ui/Surface.jsx'
import { PageHeader } from '../components/admin/PageHeader.jsx'
import { StatusTag } from '../components/admin/StatusTag.jsx'

export default function AdminMenu() {
  const location = useLocation()
  const [items, setItems] = useState([])
  const [categories, setCategories] = useState([])
  const [state, setState] = useState('loading')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(null)
  const [categoryName, setCategoryName] = useState('')
  const [categoryError, setCategoryError] = useState('')
  const load = useCallback(async () => {
    setState('loading'); setError('')
    try { const [c, i] = await Promise.all([adminMenu.categories(), adminMenu.items()]); setCategories(c); setItems(i); setState('success') }
    catch (e) { setError(e.message); setState('error') }
  }, [])
  useEffect(() => { let active = true; Promise.all([adminMenu.categories(), adminMenu.items()]).then(([c, i]) => { if(active){setCategories(c);setItems(i);setState('success')} }).catch((e) => {if(active){setError(e.message);setState('error')}}); return () => {active=false} }, [])
  async function toggle(id) { setBusy(id); setError(''); try { const item = await adminMenu.toggle(id); setItems((all) => all.map((entry) => entry.id === id ? item : entry)) } catch (e) { setError(e.message) } finally { setBusy(null) } }
  async function reorder(category, item, delta) {
    const group = items.filter((x) => x.category === category.id).sort((a,b) => a.display_order - b.display_order)
    const from = group.findIndex((x) => x.id === item.id), to = from + delta
    if (to < 0 || to >= group.length) return
    ;[group[from], group[to]] = [group[to], group[from]]
    const updates = group.map((x, index) => ({ id: x.id, display_order: index }))
    setBusy(item.id); setError('')
    try { await adminMenu.reorder(updates); setItems((all) => all.map((x) => { const change = updates.find((u) => u.id === x.id); return change ? { ...x, display_order: change.display_order } : x })) }
    catch (e) { setError(e.message) } finally { setBusy(null) }
  }
  async function addCategory(event) { event.preventDefault(); setCategoryError(''); try { const slug = categoryName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); await adminMenu.createCategory({ name: categoryName.trim(), slug }); setCategoryName(''); await load() } catch (e) { setCategoryError(e.fields ? Object.values(e.fields).flat().join(' ') : e.message) } }
  async function removeCategory(category) { if (!window.confirm(`Delete ${category.name}?`)) return; setCategoryError(''); try { await adminMenu.deleteCategory(category.id); await load() } catch (e) { setCategoryError(e.fields ? Object.values(e.fields).flat().join(' ') : e.message) } }
  const countFor = (category) => items.filter((item) => item.category === category.id).length
  return <>
    <PageHeader title="Menu" description="Categories, dishes, prices and availability."><Button to="/admin/menu/new">Add menu item</Button></PageHeader>
    {location.state?.message && <p role="status" className="operator-notice mt-6">{location.state.message}</p>}
    {error && <div role="alert" className="operator-notice mt-6 flex flex-wrap items-center justify-between gap-3" data-tone="danger"><span>{error}</span><Button variant="ghost" size="sm" onClick={load}>Retry</Button></div>}
    <Surface as="section" aria-labelledby="categories-title" className="mt-8 p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 id="categories-title" className="operator-subhead">Categories</h2><p className="text-small text-ink-muted tabular-nums">{categories.length} {categories.length === 1 ? 'category' : 'categories'}</p></div>
      {categoryError && <p role="alert" className="operator-notice mt-4" data-tone="danger">{categoryError}</p>}
      <form onSubmit={addCategory} className="mt-4 flex flex-wrap items-end gap-3"><label className="operator-field min-w-48 flex-1" htmlFor="category-name">New category<input id="category-name" required maxLength={80} value={categoryName} onChange={(e) => setCategoryName(e.target.value)} placeholder="For example, Breakfast" className="operator-control bg-base"/></label><Button type="submit" size="sm">Add category</Button></form>
      {categories.length > 0 && <ul className="mt-5 grid gap-px overflow-hidden rounded-frame border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">{categories.map((c) => <li key={c.id} className="flex min-h-touch items-center justify-between gap-3 bg-surface-1 py-1 pr-1 pl-4 text-small"><span className="min-w-0 truncate font-medium">{c.name} <span className="font-normal text-ink-faint tabular-nums">· {countFor(c)}</span></span><button type="button" aria-label={`Delete ${c.name} category`} onClick={() => removeCategory(c)} className="min-h-touch shrink-0 rounded-control px-3 text-ink-muted transition-colors duration-(--duration-micro) ease-state hover:bg-surface-2 hover:text-danger">Delete</button></li>)}</ul>}
    </Surface>
    {state === 'loading' && <p role="status" className="py-12 text-small text-ink-muted">Loading menu…</p>}
    {state === 'success' && items.length === 0 && <p role="status" className="mt-8 border-y border-line py-8 text-small text-ink-muted">No menu items yet. Add the first item to get started.</p>}
    {state === 'success' && categories.map((category) => { const group = items.filter((i) => i.category === category.id).sort((a,b) => a.display_order-b.display_order); if (!group.length) return null; return <section key={category.id} aria-labelledby={`category-${category.id}`} className="mt-10">
      <div className="operator-section-head"><h2 id={`category-${category.id}`} className="operator-subhead">{category.name}</h2><p className="tabular-nums">{group.length} {group.length === 1 ? 'item' : 'items'}</p></div>
      <ul>{group.map((item, index) => <li key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 border-b border-line py-3 md:grid-cols-[minmax(0,1fr)_7.5rem_auto_auto]">
        <div className="min-w-0"><p className="truncate font-semibold">{item.name}</p><p className="text-small tabular-nums text-ink-muted">PKR {item.price}</p></div>
        <span className="justify-self-end md:justify-self-start"><StatusTag tone={item.is_available ? 'neutral' : 'muted'}>{item.is_available ? 'Available' : 'Unavailable'}</StatusTag></span>
        <div role="group" aria-label={`Reorder ${item.name}`} className="flex">
          <button type="button" disabled={busy === item.id || index === 0} onClick={() => reorder(category,item,-1)} aria-label={`Move ${item.name} up`} className="min-h-touch rounded-l-control border border-line-strong px-3 text-small text-ink transition-colors duration-(--duration-micro) ease-state hover:bg-surface-2 disabled:opacity-40">Up</button>
          <button type="button" disabled={busy === item.id || index === group.length-1} onClick={() => reorder(category,item,1)} aria-label={`Move ${item.name} down`} className="-ml-px min-h-touch rounded-r-control border border-line-strong px-3 text-small text-ink transition-colors duration-(--duration-micro) ease-state hover:bg-surface-2 disabled:opacity-40">Down</button>
        </div>
        <div className="flex flex-wrap justify-end gap-2"><Button variant="ghost" size="sm" disabled={busy === item.id} onClick={() => toggle(item.id)}>{item.is_available ? 'Mark unavailable' : 'Make available'}</Button><Button variant="ghost" size="sm" to={`/admin/menu/${item.id}/edit`} aria-label={`Edit ${item.name}`}>Edit</Button></div>
      </li>)}</ul>
    </section> })}
  </>
}
