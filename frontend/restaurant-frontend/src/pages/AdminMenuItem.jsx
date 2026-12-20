import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { adminMenu } from '../api/adminMenu.js'
import { Button } from '../components/ui/Button.jsx'
import { Surface } from '../components/ui/Surface.jsx'
import { PageHeader } from '../components/admin/PageHeader.jsx'

const TAGS = ['vegetarian','vegan','spicy','contains_nuts','contains_dairy','gluten_free']
const labelTag = (tag) => tag.replaceAll('_', ' ')

export default function AdminMenuItem() {
  const { id } = useParams(), navigate = useNavigate(), editing = Boolean(id)
  const location = useLocation()
  const [categories, setCategories] = useState([])
  const [fields, setFields] = useState({ name:'', description:'', price:'', category:'', tags:[], is_available:true })
  const [imageUrl, setImageUrl] = useState(null), [imageFile, setImageFile] = useState(null), [removeImage, setRemoveImage] = useState(false)
  const [loading, setLoading] = useState(true), [submitting, setSubmitting] = useState(false), [error, setError] = useState(''), [fieldErrors, setFieldErrors] = useState({})
  const previewUrl = useMemo(() => imageFile ? URL.createObjectURL(imageFile) : '', [imageFile])
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl) }, [previewUrl])
  useEffect(() => { let live = true; Promise.all([adminMenu.categories(), adminMenu.items()]).then(([cats, items]) => { if (!live) return; setCategories(cats); if (editing) { const item = items.find((entry) => String(entry.id) === id); if (!item) throw new Error('Menu item not found.'); setFields({ name:item.name, description:item.description, price:item.price, category:String(item.category), tags:item.tags ?? [], is_available:item.is_available }); setImageUrl(item.image_url) } else if (cats[0]) setFields((v) => ({...v, category:String(cats[0].id)})); setLoading(false) }).catch((e) => { if(live){setError(e.message);setLoading(false)} }); return () => {live=false} }, [id, editing])
  function change(key, value) { setFields((v) => ({...v,[key]:value})); setFieldErrors((v) => ({...v,[key]:null})) }
  async function submit(event) { event.preventDefault(); setSubmitting(true);setError('');setFieldErrors({}); const data={...fields, category:Number(fields.category), price:fields.price, tags:fields.tags}; try { let item=editing?await adminMenu.updateItem(id,data):await adminMenu.createItem(data); if(imageFile) item=await adminMenu.uploadImage(item.id,imageFile); else if(editing&&removeImage) item=await adminMenu.removeImage(item.id); navigate('/admin/menu',{replace:true,state:{message:'Menu item saved.'}}) } catch(e) { setError(e.message); setFieldErrors(e.fields ?? {}) } finally {setSubmitting(false)} }
  async function deleteItem() { if(!window.confirm('Delete this menu item?'))return; setSubmitting(true);try{await adminMenu.deleteItem(id);navigate('/admin/menu',{replace:true})}catch(e){setError(e.fields?Object.values(e.fields).flat().join(' '):e.message)}finally{setSubmitting(false)} }
  const errorFor = (name) => fieldErrors[name] ? <span className="text-small font-normal text-danger">{Array.isArray(fieldErrors[name])?fieldErrors[name].join(' '):fieldErrors[name]}</span> : null
  const title = editing ? 'Edit item' : 'New item'
  const header = <PageHeader title={title}><Button variant="ghost" size="sm" to="/admin/menu">Back to menu</Button></PageHeader>
  if(loading)return <>{header}<p role="status" className="py-12 text-small text-ink-muted">Loading item editor…</p></>
  return <>{header}
    {error && <p role="alert" className="operator-notice mt-6" data-tone="danger">{error}</p>}{location.state?.message&&<p role="status" className="operator-notice mt-6">{location.state.message}</p>}
    {categories.length===0?<div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-y border-line py-6"><p className="text-small text-ink-muted">Create a category before adding a menu item.</p><Button variant="ghost" size="sm" to="/admin/menu">Go to categories</Button></div>:<form onSubmit={submit} className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
      <Surface className="grid gap-5 p-5 sm:p-7">
        <h2 className="operator-subhead">Details</h2>
        <label className="operator-field">Name<input required maxLength={120} value={fields.name} onChange={(e)=>change('name',e.target.value)} aria-invalid={fieldErrors.name ? true : undefined} className="operator-control bg-base"/>{errorFor('name')}</label>
        <label className="operator-field">Description<textarea rows="4" value={fields.description} onChange={(e)=>change('description',e.target.value)} aria-invalid={fieldErrors.description ? true : undefined} className="operator-control bg-base"/>{errorFor('description')}</label>
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="operator-field">Price (PKR)<input required type="number" min="0" step="0.01" inputMode="decimal" value={fields.price} onChange={(e)=>change('price',e.target.value)} aria-invalid={fieldErrors.price ? true : undefined} className="operator-control bg-base tabular-nums"/>{errorFor('price')}</label>
          <label className="operator-field">Category<select required value={fields.category} onChange={(e)=>change('category',e.target.value)} className="operator-control bg-base">{categories.map((c)=><option key={c.id} value={c.id}>{c.name}</option>)}</select>{errorFor('category')}</label>
        </div>
        <div className="border-t border-line pt-5"><fieldset className="min-w-0"><legend className="mb-2 text-small font-medium">Dietary tags</legend><div className="grid grid-cols-2 gap-x-4 sm:grid-cols-3">{TAGS.map((tag)=><label key={tag} className="flex min-h-touch items-center gap-3 text-small capitalize"><input type="checkbox" className="size-4" checked={fields.tags.includes(tag)} onChange={(e)=>change('tags',e.target.checked?[...fields.tags,tag]:fields.tags.filter((t)=>t!==tag))}/>{labelTag(tag)}</label>)}</div>{errorFor('tags')}</fieldset></div>
        <label className="flex min-h-touch items-center gap-3 border-t border-line pt-5 text-small font-medium"><input type="checkbox" className="size-4" checked={fields.is_available} onChange={(e)=>change('is_available',e.target.checked)}/>Available to order</label>
      </Surface>
      <div className="grid content-start gap-4 lg:sticky lg:top-6"><Surface className="p-5"><h2 className="operator-subhead">Item photo</h2><div className="mt-4 aspect-4/3 w-full overflow-hidden rounded-frame border border-line bg-surface-2">{previewUrl?<img src={previewUrl} alt="Selected item preview" width="640" height="480" className="h-full w-full object-cover"/>:imageUrl&&!removeImage?<img src={imageUrl} alt={`${fields.name || 'Menu item'} preview`} className="photo-grade h-full w-full object-cover" width="640" height="480"/>:<div className="flex h-full flex-col items-center justify-center gap-2 p-5 text-center"><p className="label text-ink-faint">Photo frame</p><p className="font-display text-title text-ink-muted">{fields.name||'Menu item'}</p></div>}</div><label className="operator-field mt-4">Upload a photo<span className="operator-hint">JPEG, PNG or WebP, up to 5 MB.</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e)=>{setImageFile(e.target.files?.[0]??null);setRemoveImage(false)}} className="min-h-touch max-w-full text-small font-normal text-ink-muted file:mr-3 file:min-h-touch file:cursor-pointer file:rounded-control file:border file:border-line-strong file:bg-transparent file:px-4 file:font-semibold file:text-ink hover:file:bg-surface-2"/>{errorFor('image')}</label>{imageUrl&&!removeImage&&<Button variant="ghost" size="sm" onClick={()=>{setRemoveImage(true);setImageFile(null)}} className="mt-3">Remove current photo</Button>}{removeImage&&<p className="mt-3 text-small text-ink-muted">The photo will be removed when you save.</p>}</Surface><Button type="submit" disabled={submitting||loading}>{submitting?'Saving…':'Save item'}</Button>{editing&&<Button variant="danger" onClick={deleteItem} disabled={submitting}>Delete item</Button>}</div>
    </form>}</>
}
