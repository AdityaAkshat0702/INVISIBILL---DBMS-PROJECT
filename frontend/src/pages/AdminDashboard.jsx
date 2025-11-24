import React, { useEffect, useState } from 'react'
import axios from 'axios'

export default function AdminDashboard({ token, user, onLogout }){
  const [users, setUsers] = useState([])
  const [events, setEvents] = useState([])
  const [categories, setCategories] = useState([])
  const [stats, setStats] = useState(null)
  const [newCat, setNewCat] = useState('')
  const [auditLogs, setAuditLogs] = useState([])
  const [newAdmin, setNewAdmin] = useState({ name: '', email: '', password: '' })

  useEffect(()=>{
    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`
    fetchUsers()
    fetchCategories()
    fetchStats()
  const evt = new EventSource(`/api/admin/stream?token=${token}`)
    evt.onmessage = (m) => {
      try{ const d = JSON.parse(m.data); setEvents(prev=>[d,...prev].slice(0,50)) }catch(e){}
    }
    evt.addEventListener('subscription_created', e=>{
      try{ const d = JSON.parse(e.data); setEvents(prev=>[{type:'created',...d},...prev].slice(0,50)); fetchUsers() }catch(e){}
    })
    evt.addEventListener('subscription_deleted', e=>{
      try{ const d = JSON.parse(e.data); setEvents(prev=>[{type:'deleted',...d},...prev].slice(0,50)); fetchUsers() }catch(e){}
    })
    return ()=> evt.close()
  }, [])

  async function fetchUsers(){
    const res = await axios.get('/api/admin/users')
    setUsers(res.data.users)
  }

  async function fetchCategories(){
    const res = await axios.get('/api/categories')
    setCategories(res.data.categories)
  }

  async function fetchStats(){
    try{
      const res = await axios.get('/api/admin/stats')
      setStats(res.data)
    }catch(e){ console.error('fetch stats', e) }
  }

  async function addCategory(){
    if(!newCat) return alert('Enter name')
    try{
      await axios.post('/api/categories', { name: newCat })
      setNewCat('')
      fetchCategories()
      fetchAudit()
    }catch(err){ alert('Add failed') }
  }

  async function delCategory(id){
    if(!confirm('Delete category?')) return
    try{ await axios.delete(`/api/categories/${id}`); fetchCategories() }catch(e){ alert('Delete failed') }
  }

  async function fetchAudit(){
    try{
      const res = await axios.get('/api/admin/audit')
      setAuditLogs(res.data.logs)
    }catch(e){ console.error('fetch audit', e) }
  }

  async function createAdmin(){
    if(!newAdmin.name || !newAdmin.email || !newAdmin.password) return alert('fill all')
    try{
      await axios.post('/api/admin/create-admin', newAdmin)
      setNewAdmin({ name: '', email: '', password: '' })
      fetchUsers(); fetchAudit()
      alert('Admin created')
    }catch(e){ console.error(e); alert('Create admin failed') }
  }

  async function promoteUser(id){
    if(!confirm('Promote user to admin?')) return
    try{ await axios.post(`/api/admin/users/${id}/promote`); fetchUsers(); fetchAudit(); alert('Promoted') }catch(e){ console.error(e); alert('Promote failed') }
  }

  return (
    <div style={{padding:20}}>
      <header style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
        <h2>Admin Console</h2>
        <div>
          <span style={{marginRight:12}}>{user?.name}</span>
          <button onClick={onLogout}>Logout</button>
        </div>
      </header>

      <section style={{display:'flex',gap:20,marginTop:20}}>
        <div style={{flex:1,background:'#fff',padding:16,borderRadius:8}}>
          {stats && (
            <div style={{marginBottom:12,padding:12,background:'#f7f7fb',borderRadius:6}}>
              <h3>Summary</h3>
              <div style={{display:'flex',gap:16,flexWrap:'wrap'}}>
                <div><strong>Total users:</strong> {stats.total_users}</div>
                <div><strong>Overall avg subscription amount:</strong> {stats.overall_avg_subscription_amount}</div>
                <div><strong>Avg subscriptions / user:</strong> {stats.avg_subscriptions_per_user}</div>
              </div>
              <h4 style={{marginTop:8}}>Top categories by spend</h4>
              <ul>
                {stats.top_categories?.map((c,i)=>(<li key={i}>{c.category} — {c.total_spend}</li>))}
              </ul>
            </div>
          )}
          <h3>Users</h3>
          <table>
            <thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Admin</th><th>Subscriptions</th><th>Total Spend</th></tr></thead>
            <tbody>
              {users.map(u=> (
                <tr key={u.user_id}><td>{u.user_id}</td><td>{u.name}</td><td>{u.email}</td><td>{u.is_admin? 'Yes':'No'}</td><td>{u.subscription_count}</td><td>{u.total_spend || 0}</td><td>{!u.is_admin && <button onClick={()=>promoteUser(u.user_id)}>Promote</button>}</td></tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{width:420,background:'#fff',padding:16,borderRadius:8}}>
          <h3>Recent Events</h3>
          <ul>
            {events.map((ev, i)=> <li key={i}>{JSON.stringify(ev)}</li>)}
          </ul>
          <h3 style={{marginTop:12}}>Create Admin</h3>
          <div style={{display:'flex',flexDirection:'column',gap:8}}>
            <input placeholder="Full name" value={newAdmin.name} onChange={e=>setNewAdmin({...newAdmin,name:e.target.value})} />
            <input placeholder="Email" value={newAdmin.email} onChange={e=>setNewAdmin({...newAdmin,email:e.target.value})} />
            <input placeholder="Password" value={newAdmin.password} onChange={e=>setNewAdmin({...newAdmin,password:e.target.value})} />
            <button onClick={createAdmin}>Create Admin</button>
          </div>
          <h3 style={{marginTop:12}}>Categories</h3>
          <div>
            <input placeholder="New category" value={newCat} onChange={e=>setNewCat(e.target.value)} />
            <button onClick={addCategory}>Add</button>
          </div>
          <ul>
            {categories.map(c=> <li key={c.id}>{c.name} <button onClick={()=>delCategory(c.id)}>Delete</button></li>)}
          </ul>
          <h3 style={{marginTop:12}}>Audit Logs</h3>
          <div style={{maxHeight:200,overflow:'auto'}}>
            <table style={{width:'100%'}}>
              <thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Target</th><th>Details</th></tr></thead>
              <tbody>
                {auditLogs.map(a=> <tr key={a.id}><td>{a.created_at}</td><td>{a.actor_id}</td><td>{a.action}</td><td>{a.target_type}:{a.target_id}</td><td>{a.details}</td></tr>)}
              </tbody>
            </table>
          </div>
        </div>
      </section>

    </div>
  )
}
