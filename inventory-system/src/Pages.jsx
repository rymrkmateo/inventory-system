import { useState } from 'react'
import { db } from './supabase'
import { exportPdf } from './pdf'

export function Stock({ products, run }) {
  const [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault()
    const form = e.target
    const f = Object.fromEntries(new FormData(form))
    const p = products.find(p => String(p.id) === f.product_id)
    if (f.type === 'out' && Number(f.quantity) > p.quantity) return alert(`Only ${p.quantity} ${p.unit} available.`)
    f.empties = Number(f.empties || 0)
    if (f.type === 'in' && f.empties > p.empty_quantity) return alert(`Only ${p.empty_quantity} empty cylinders on hand.`)
    setBusy(true)
    if (await run(db.from('transactions').insert(f))) { form.reset(); alert('Stock recorded.') }
    setBusy(false)
  }
  return (
    <form onSubmit={submit}>
      <h2>Record stock</h2>
      <label>Product<select name="product_id" required><option value="">Choose a product</option>
        {products.map(p => <option key={p.id} value={p.id}>{p.name} ({p.quantity})</option>)}</select></label>
      <label>Type<select name="type"><option value="in">Stock in</option><option value="out">Stock out</option></select></label>
      <label>Quantity<input name="quantity" type="number" min="1" required /></label>
      <label>Empty cylinders (stock out: returned by customer; stock in: sent to supplier)<input name="empties" type="number" min="0" defaultValue="0" /></label>
      <label>Note<input name="note" /></label>
      <button disabled={busy}>Record stock</button>
    </form>
  )
}

export function Reports({ products, tx, role, run }) {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const day = t => new Date(t.created_at).toLocaleDateString('en-CA')
  const list = tx.filter(t => (!from || day(t) >= from) && (!to || day(t) <= to))
  const corrected = new Set(tx.map(t => t.corrects).filter(Boolean))
  function correct(t) {
    const reason = prompt('Reason for reversing this entry:')?.trim()
    if (!reason) return
    run(db.from('transactions').insert({ product_id: t.product_id, type: t.type === 'in' ? 'out' : 'in',
      quantity: t.quantity, empties: t.empties, corrects: t.id, note: `Correction: ${reason}` }))
  }
  const sum = type => list.filter(t => !t.corrects && !corrected.has(t.id) && t.type === type).reduce((n, t) => n + t.quantity, 0)
  const low = products.filter(p => p.quantity <= p.reorder_level)
  return (
    <>
      <h2>Summary</h2>
      <button onClick={() => exportPdf(products, list).catch(e => alert(e.message))}>Export PDF</button>
      <button onClick={() => exportCsv(list)}>Export CSV (computer)</button>
      <p>{products.length} products, {low.length} low on stock</p>
      {low.map(p => <p key={p.id} className="low">{p.name}: {p.quantity} {p.unit} left</p>)}
      <label>From<input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
      <label>To<input type="date" value={to} onChange={e => setTo(e.target.value)} /></label>
      <p>Stock in: <b>{sum('in')}</b>. Stock out: <b>{sum('out')}</b>.</p>
      {list.map(t => (
        <article key={t.id}>
          <div><b>{t.products?.name}</b><small>{new Date(t.created_at).toLocaleString()} by {t.profiles?.full_name}{t.note && `, ${t.note}`}</small></div>
          <strong>{t.type === 'in' ? '+' : '−'}{t.quantity}</strong>
          {role === 'admin' && !t.corrects && !corrected.has(t.id) && <button className="plain" onClick={() => correct(t)}>Reverse</button>}
        </article>
      ))}
    </>
  )
}

export function Categories({ categories, run }) {
  async function add(e) {
    e.preventDefault()
    const form = e.target
    if (await run(db.from('categories').insert({ name: form.cat.value.trim() }))) form.reset()
  }
  return (
    <>
      <form onSubmit={add}><input name="cat" placeholder="New category" required /><button>Add category</button></form>
      {categories.map(c => (
        <article key={c.id}><div><b>{c.name}</b></div>
          <button className="plain" onClick={() => confirm(`Delete ${c.name}?`) && run(db.from('categories').delete().eq('id', c.id))}>Delete</button>
        </article>
      ))}
    </>
  )
}

function exportCsv(list) {
  // quote every cell; a leading ' stops Excel from running typed formulas
  const cell = v => '"' + String(v ?? '').replace(/^[=+\-@]/, "'$&").replaceAll('"', '""') + '"'
  const rows = [['Date', 'Product', 'Type', 'Quantity', 'By', 'Note'],
    ...list.map(t => [new Date(t.created_at).toLocaleString(), t.products?.name, t.type, t.quantity, t.profiles?.full_name, t.note])]
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([rows.map(r => r.map(cell).join(',')).join('\n')], { type: 'text/csv' }))
  a.download = 'regasco-transactions.csv'
  a.click()
}

export function Users({ users, me, run }) {
  async function create(e) {
    e.preventDefault()
    const form = e.target
    const { data, error } = await db.functions.invoke('create-user', { body: Object.fromEntries(new FormData(form)) })
    if (error || data.error) return alert(error?.message || data.error)
    form.reset()
    await run(Promise.resolve({}))
    alert('Account created.')
  }
  return (
    <>
      <h2>Users</h2>
      <form onSubmit={create}>
        <input name="full_name" placeholder="Full name" required />
        <input name="email" type="email" placeholder="Email" required />
        <input name="password" type="password" placeholder="Temporary password" minLength="8" required />
        <select name="role"><option value="staff">Staff</option><option value="manager">Manager</option></select>
        <button>Create account</button>
      </form>
      {users.map(u => (
        <article key={u.id}>
          <div><b>{u.full_name}</b></div>
          <select value={u.role || ''} disabled={u.id === me.id}
            onChange={e => run(db.from('profiles').update({ role: e.target.value || null }).eq('id', u.id))}>
            <option value="">No access</option>
            <option value="staff">Staff</option><option value="manager">Manager</option>
          </select>
        </article>
      ))}
    </>
  )
}

export function Settings({ me, run, reloadMe }) {
  async function saveName(e) {
    e.preventDefault()
    if (await run(db.rpc('set_my_name', { n: e.target.full_name.value.trim() }))) { await reloadMe(); alert('Name saved.') }
  }
  async function savePassword(e) {
    e.preventDefault()
    const form = e.target
    const { error } = await db.auth.updateUser({ password: form.password.value })
    alert(error ? error.message : 'Password changed.')
    if (!error) form.reset()
  }
  return (
    <>
      <h2>Settings</h2>
      <form onSubmit={saveName}><label>Display name<input name="full_name" defaultValue={me.full_name} required /></label><button>Save name</button></form>
      <form onSubmit={savePassword}><label>New password<input name="password" type="password" minLength="8" required /></label><button>Change password</button></form>
    </>
  )
}