import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { adminMenu } from '../api/adminMenu.js'
import { Button } from '../components/ui/Button.jsx'
import { Surface } from '../components/ui/Surface.jsx'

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
  const errorFor = (name) => fieldErrors[name] ? <span className="mt-1 block text-small text-danger">{Array.isArray(fieldErrors[name])?fieldErrors[name].join(' '):fieldErrors[name]}</span> : null
  if(loading)return <p role="status">Loading item editor…</p>
  return <><Link to="/admin/menu" className="text-small text-ink-muted underline">Back to menu</Link><h1 className="mt-4 font-display text-heading">{editing?'Edit item':'New item'}</h1>
    {error && <p role="alert" className="mt-5 border border-danger p-4 text-small">{error}</p>}{location.state?.message&&<p role="status" className="mt-4">{location.state.message}</p>}
    {categories.length===0?<Surface className="mt-6 p-5"><p>Create a category before adding a menu item.</p></Surface>:<form onSubmit={submit} className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(16rem,1fr)]">
      <Surface className="grid gap-5 p-5 sm:p-7">
        <label className="grid gap-2 text-small">Name<input required maxLength={120} value={fields.name} onChange={(e)=>change('name',e.target.value)} className="min-h-touch border border-line-strong bg-base px-3"/>{errorFor('name')}</label>
        <label className="grid gap-2 text-small">Description<textarea rows="4" value={fields.description} onChange={(e)=>change('description',e.target.value)} className="border border-line-strong bg-base p-3"/>{errorFor('description')}</label>
        <label className="grid gap-2 text-small">Price (PKR)<input required type="number" min="0" step="0.01" inputMode="decimal" value={fields.price} onChange={(e)=>change('price',e.target.value)} className="min-h-touch border border-line-strong bg-base px-3 tabular-nums"/>{errorFor('price')}</label>
        <label className="grid gap-2 text-small">Category<select required value={fields.category} onChange={(e)=>change('category',e.target.value)} className="min-h-touch border border-line-strong bg-base px-3">{categories.map((c)=><option key={c.id} value={c.id}>{c.name}</option>)}</select>{errorFor('category')}</label>
        <fieldset><legend className="text-small">Dietary tags</legend><div className="mt-2 grid grid-cols-2 gap-2">{TAGS.map((tag)=><label key={tag} className="flex min-h-touch items-center gap-2 text-small capitalize"><input type="checkbox" checked={fields.tags.includes(tag)} onChange={(e)=>change('tags',e.target.checked?[...fields.tags,tag]:fields.tags.filter((t)=>t!==tag))}/>{labelTag(tag)}</label>)}</div>{errorFor('tags')}</fieldset>
        <label className="flex min-h-touch items-center gap-3 text-small"><input type="checkbox" checked={fields.is_available} onChange={(e)=>change('is_available',e.target.checked)}/>Available to order</label>
      </Surface>
      <div className="grid content-start gap-4"><Surface className="p-5"><h2 className="text-item font-semibold">Item photo</h2><div className="mt-4 aspect-4/3 w-full overflow-hidden border border-line bg-surface-2">{previewUrl?<img src={previewUrl} alt="Selected item preview" width="640" height="480" className="h-full w-full object-cover"/>:imageUrl&&!removeImage?<img src={imageUrl} alt={`${fields.name || 'Menu item'} preview`} className="photo-grade h-full w-full object-cover" width="640" height="480"/>:<div className="flex h-full items-center justify-center p-5 text-center"><p className="font-display text-title text-ink-muted">{fields.name||'Menu item'}</p></div>}</div><label className="mt-4 grid gap-2 text-small">Upload JPEG, PNG or WebP (max 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e)=>{setImageFile(e.target.files?.[0]??null);setRemoveImage(false)}} className="min-h-touch max-w-full text-small"/>{errorFor('image')}</label>{imageUrl&&!removeImage&&<button type="button" onClick={()=>{setRemoveImage(true);setImageFile(null)}} className="mt-3 min-h-touch text-small text-ink-muted underline">Remove current image</button>}{removeImage&&<p className="mt-2 text-small">Image will be removed when you save.</p>}</Surface><Button type="submit" disabled={submitting||loading}>{submitting?'Saving…':'Save item'}</Button>{editing&&<Button variant="danger" onClick={deleteItem} disabled={submitting}>Delete item</Button>}</div>
    </form>}</>
}
