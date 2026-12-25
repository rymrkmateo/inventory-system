import { useCallback, useEffect, useState } from 'react'
import { db } from './supabase'
import Dashboard from './Dashboard.jsx'
import Products from './Products.jsx'
import { Stock, Reports, Categories, Users, Settings } from './Pages.jsx'

export default function App() {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [data, setData] = useState({ products: [], categories: [], tx: [], txCount: 0, users: [] })
  const [tab, setTab] = useState('Dashboard')
  const [error, setError] = useState('')

  useEffect(() => {
    db.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: l } = db.auth.onAuthStateChange((_, s) => setSession(s))
    return () => l.subscription.unsubscribe()
  }, [])

  const load = useCallback(async () => {
    const [p, c, t, u] = await Promise.all([
      db.from('products').select('*, categories(name)').order('name'),
      db.from('categories').select('*').order('name'),
      db.from('transactions').select('*, products(name), profiles(full_name)', { count: 'exact' }).order('created_at', { ascending: false }).limit(500),
      db.from('profiles').select('*').order('full_name'),
    ])
    const failed = p.error || c.error || t.error || u.error
    if (failed) return setError(failed.message)
    setData({ products: p.data, categories: c.data, tx: t.data, txCount: t.count, users: u.data })
  }, [])

  const userId = session?.user.id
  useEffect(() => {
    setProfile(null); setTab('Dashboard')
    if (!userId) return
    db.from('profiles').select('*').eq('id', userId).single().then(({ data, error }) => {
      if (error) return setError(error.message)
      setProfile(data); load()
    })
  }, [userId, load])

  // runs a write, shows any error, then refreshes
  async function run(query) {
    const { error } = await query
    setError(error ? error.message : '')
    if (!error) await load()
    return !error
  }

  async function login(e) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.target))
    const { error } = await db.auth.signInWithPassword(f)
    setError(error ? error.message : '')
  }

  if (!session) return (
    <main className="login">
      <h1>REGASCO Inventory</h1><p>San Carlos City Branch</p>
      <form onSubmit={login}>
        <input name="email" type="email" placeholder="Email" required />
        <input name="password" type="password" placeholder="Password" required />
        <button>Log in</button>
      </form>
      {error && <p className="error">{error}</p>}
    </main>
  )

  // the Manager has all the Admin functions
  const role = profile?.role === 'manager' ? 'admin' : profile?.role
  const icons = {
    Dashboard: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z', Products: 'M12 3l9 5v9l-9 5-9-5V8zM3 8l9 5 9-5M12 13v9',
    Stock: 'M4 8h15l-4-4M20 16H5l4 4', Reports: 'M4 21v-6M10 21V11M16 21v-8M22 21V7M3 10l7-6 5 4 6-5',
    Categories: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', Users: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-9 14-9 14 0M17 4a4 4 0 010 7M19 15q3 2 3 6',
    Settings: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3',
  }
  const icon = d => <svg className="ico" viewBox="0 0 24 24"><path d={d} /></svg>
  const tabs = Object.keys(icons).filter(t =>
    !(t === 'Stock' && role === 'manager') && !(['Categories', 'Users'].includes(t) && role !== 'admin'))
  const Page = { Dashboard, Products, Stock, Reports, Categories, Users, Settings }[tab]
  const go = t => { setTab(t); setError(''); load() }
  const reloadMe = async () => {
    const { data } = await db.from('profiles').select('*').eq('id', userId).single()
    if (data) setProfile(data)
  }

  return (
    <div className="shell">
      <nav>
        <img src="/logo.png" alt="REGASCO" />
        {role && tabs.map(t => <button key={t} className={t === tab ? 'on' : ''} onClick={() => go(t)}>{icon(icons[t])}{t}</button>)}
        <button onClick={() => db.auth.signOut()}>{icon('M10 3H4v18h6M9 12h12l-4-4M21 12l-4 4')}Log out</button>
      </nav>
      <div className="content">
        <header className={tab === 'Dashboard' ? 'hero' : 'bar'}>
          {tab === 'Dashboard' && <>
            <div className="sky" />
            <img className="art" src="/art.png" alt="" />
            <div className="welcome"><h2>Welcome back,<br /><b>{profile?.full_name?.split('@')[0]}!</b></h2><p>Manage your inventory efficiently and keep your stock in check.</p></div>
          </>}
          <div className="heading"><h1>REGASCO Inventory Management</h1><small>San Carlos City Branch</small></div>
          <div className="user"><span>{icon(icons.Users.split('M2')[0])}</span><div><b>{profile?.full_name?.split('@')[0]}</b><small>{profile?.role}</small></div></div>
        </header>
        <main className={tab === 'Dashboard' ? '' : 'card'}>
          {error && <p className="error">{error}</p>}
          {role ? <Page {...data} role={role} me={profile} run={run} go={go} reloadMe={reloadMe} />
            : <p>{profile ? 'Your account has no role yet. Ask the Manager to assign one.' : 'Loading…'}</p>}
        </main>
      </div>
    </div>
  )
}