import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { adminMenu } from '../api/adminMenu.js'
import { Button } from '../components/ui/Button.jsx'
import { Surface } from '../components/ui/Surface.jsx'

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
  return <>
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="label text-ink-muted">Admin / Menu</p><h1 className="mt-2 font-display text-heading">Menu management</h1></div><Button to="/admin/menu/new">Add menu item</Button></div>
    {location.state?.message && <p role="status" className="mt-4 border border-line-strong p-3 text-small">{location.state.message}</p>}
    {error && <p role="alert" className="mt-5 border border-danger p-4 text-small">{error} <button onClick={load} className="ml-3 underline">Retry</button></p>}
    {categoryError && <p role="alert" className="mt-4 border border-danger p-3 text-small">{categoryError}</p>}
    <Surface className="mt-7 p-5"><h2 className="text-item font-semibold">Categories</h2><form onSubmit={addCategory} className="mt-3 flex flex-wrap gap-3"><label className="sr-only" htmlFor="category-name">New category name</label><input id="category-name" required maxLength={80} value={categoryName} onChange={(e) => setCategoryName(e.target.value)} placeholder="New category" className="min-h-touch min-w-48 flex-1 border border-line-strong bg-base px-3"/><Button type="submit">Add category</Button></form><ul className="mt-4 flex flex-wrap gap-2">{categories.map((c) => <li key={c.id} className="flex items-center gap-2 border border-line px-3 py-2 text-small">{c.name}<button aria-label={`Delete ${c.name} category`} onClick={() => removeCategory(c)} className="min-h-8 px-2 text-ink-muted underline">Delete</button></li>)}</ul></Surface>
    {state === 'loading' && <p role="status" className="py-12 text-ink-muted">Loading menu…</p>}
    {state === 'success' && items.length === 0 && <Surface className="mt-6 p-6"><p>No menu items yet. Add the first item to get started.</p></Surface>}
    {state === 'success' && categories.map((category) => { const group = items.filter((i) => i.category === category.id).sort((a,b) => a.display_order-b.display_order); if (!group.length) return null; return <section key={category.id} className="mt-8"><h2 className="border-b border-line-strong pb-3 font-display text-title">{category.name}</h2><ul>{group.map((item, index) => <li key={item.id} className="grid grid-cols-[1fr_auto] gap-4 border-b border-line py-4 sm:grid-cols-[1fr_auto_auto_auto]"><div className="min-w-0"><p className="font-semibold">{item.name}</p><p className="text-small tabular-nums text-ink-muted">PKR {item.price}</p></div><span className="self-center text-small">{item.is_available ? 'Available' : 'Unavailable'}</span><div className="flex gap-1"><button disabled={busy === item.id || index === 0} onClick={() => reorder(category,item,-1)} aria-label={`Move ${item.name} up`} className="min-h-touch px-3 underline disabled:opacity-40">Up</button><button disabled={busy === item.id || index === group.length-1} onClick={() => reorder(category,item,1)} aria-label={`Move ${item.name} down`} className="min-h-touch px-3 underline disabled:opacity-40">Down</button></div><div className="flex gap-3"><button disabled={busy === item.id} onClick={() => toggle(item.id)} className="min-h-touch px-2 text-small underline">{item.is_available ? 'Mark unavailable' : 'Make available'}</button><Link to={`/admin/menu/${item.id}/edit`} className="flex min-h-touch items-center px-2 text-small underline">Edit</Link></div></li>)}</ul></section> })}
  </>
}
