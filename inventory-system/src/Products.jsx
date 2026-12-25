import { useState } from 'react'
import { db } from './supabase'

export default function Products({ products, categories, role, run }) {
  const [search, setSearch] = useState('')
  const [cat, setCat] = useState('')
  const [edit, setEdit] = useState(null)
  const shown = products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()) && (!cat || String(p.category_id) === cat))

  async function save(e) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.target))
    const row = { ...f, category_id: f.category_id || null, reorder_level: Number(f.reorder_level) }
    const q = edit.id ? db.from('products').update(row).eq('id', edit.id) : db.from('products').insert(row)
    if (await run(q)) setEdit(null)
  }

  const options = categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)

  if (edit) return (
    <form onSubmit={save}>
      <h2>{edit.id ? 'Edit product' : 'Add product'}</h2>
      <label>Name<input name="name" defaultValue={edit.name} required /></label>
      <label>Category<select name="category_id" defaultValue={edit.category_id || ''}><option value="">None</option>{options}</select></label>
      <label>Unit<input name="unit" defaultValue={edit.unit || 'pcs'} required /></label>
      <label>Reorder level<input name="reorder_level" type="number" min="0" defaultValue={edit.reorder_level ?? 5} required /></label>
      <button>Save product</button>
      <button type="button" className="plain" onClick={() => setEdit(null)}>Cancel</button>
    </form>
  )

  return (
    <>
      <input placeholder="Search products" value={search} onChange={e => setSearch(e.target.value)} />
      <select value={cat} onChange={e => setCat(e.target.value)}><option value="">All categories</option>{options}</select>
      {role !== 'staff' && <button onClick={() => setEdit({})}>+ Add product</button>}
      {!shown.length && <p>No products found.</p>}
      {shown.map(p => (
        <article key={p.id}>
          <div><b>{p.name}</b><small>{p.categories?.name || 'No category'}{p.empty_quantity > 0 && ` · ${p.empty_quantity} empty`}</small></div>
          <strong className={p.quantity <= p.reorder_level ? 'low' : ''}>{p.quantity} {p.unit}</strong>
          {<button className="plain" onClick={() => setEdit(p)}>Edit</button>}
          {role === 'admin' && <button className="plain" onClick={() => confirm(`Delete ${p.name}?`) && run(db.from('products').delete().eq('id', p.id))}>Delete</button>}
        </article>
      ))}
    </>
  )
}