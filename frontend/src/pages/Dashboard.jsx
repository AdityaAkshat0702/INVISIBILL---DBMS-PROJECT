import React, { useEffect, useState } from 'react'
import axios from 'axios'
// chart libraries are dynamically imported when needed so dev server won't fail if not installed

export default function Dashboard({ token, user, onLogout }){
  const [subscriptions, setSubscriptions] = useState([])
  const [categories, setCategories] = useState([])
  const [form, setForm] = useState({ name: '', amount: '', category_id: '', billing_cycle: 'Monthly', start_date: '' })
  const [notifications, setNotifications] = useState([])
  const [analytics, setAnalytics] = useState({ sql: '', rows: [] })

  useEffect(()=>{
    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`
    fetchSubscriptions()
    fetchCategories()
    fetchNotifications()
  }, [])

  async function fetchSubscriptions(){
    const res = await axios.get('/api/subscriptions')
    setSubscriptions(res.data.subscriptions)
  }

  async function fetchCategories(){
    const res = await axios.get('/api/categories')
    setCategories(res.data.categories)
  }

  async function fetchNotifications(){
    const res = await axios.get('/api/notifications')
    setNotifications(res.data.notifications)
  }

  async function addSub(e){
    e.preventDefault()
    const categoryName = categories.find(c=>c.id==form.category_id)?.name || 'Uncategorized'
    const confirmMsg = `Add subscription:\nName: ${form.name}\nAmount: ${form.amount}\nCategory: ${categoryName}\nBilling: ${form.billing_cycle}\n\nProceed?`
    if(!window.confirm(confirmMsg)) return
    try{
      // compute next_due_date from start_date and billing cycle
      function computeNextDue(startDateStr, billing){
        if(!startDateStr) return null
        const start = new Date(startDateStr)
        const now = new Date()
        let next = new Date(start)
        const addInterval = (d, billingType) => {
          const nd = new Date(d)
          if(billingType === 'Monthly') nd.setMonth(nd.getMonth() + 1)
          else nd.setFullYear(nd.getFullYear() + 1)
          return nd
        }
        // advance until it's in the future (next due)
        while(next <= now){
          next = addInterval(next, billing)
          // safety to avoid infinite loops
          if(next.getFullYear() > now.getFullYear() + 50) break
        }
        const yyyy = next.getFullYear()
        const mm = String(next.getMonth()+1).padStart(2,'0')
        const dd = String(next.getDate()).padStart(2,'0')
        return `${yyyy}-${mm}-${dd}`
      }

      const next_due_date = computeNextDue(form.start_date, form.billing_cycle)

      await axios.post('/api/subscriptions', { name: form.name, amount: parseFloat(form.amount), category_id: parseInt(form.category_id), category: categoryName, billing_cycle: form.billing_cycle, start_date: form.start_date || null, next_due_date })
  setForm({ name: '', amount: '', category_id: '', billing_cycle: 'Monthly', start_date: '' })
      fetchSubscriptions()
      fetchNotifications()
      // If the monthly spend modal is open, refresh it so data stays in sync
      if(showSpendModal) await openMonthlySpend()
    }catch(err){
      console.error('Add subscription failed', err)
      alert('Failed to add subscription. See console for details.')
    }
  }

  async function delSub(id, name){
    const confirmMsg = `Delete subscription:\n${name || id}\n\nThis action cannot be undone. Continue?`
    if(!window.confirm(confirmMsg)) return
    try{
      await axios.delete(`/api/subscriptions/${id}`)
      fetchSubscriptions()
    }catch(err){
      console.error('Delete failed', err)
      alert('Failed to delete subscription. See console for details.')
    }
  }

  async function runAnalytics(type){
    const res = await axios.get(`/api/analytics/${type}`)
    setAnalytics(res.data)
  }

  // modal for monthly-category pie
  const [showSpendModal, setShowSpendModal] = useState(false)
  const [categoryBreakdown, setCategoryBreakdown] = useState([])
  const [chartLib, setChartLib] = useState(null)
  const [chartLoadError, setChartLoadError] = useState(null)

  async function openMonthlySpend(){
    try{
      const res = await axios.get('/api/analytics/monthly-category')
      setCategoryBreakdown(res.data?.rows || res.rows || [])
      // try to dynamically load chart libraries; if missing, show a friendly message and fallback to table
      try{
        // use non-static dynamic import (variable) so Vite does not try to pre-bundle when package is missing
        const rcName = 'react-chartjs-2'
        const cjName = 'chart.js'
        const rc = await import(rcName)
        const cj = await import(cjName)
        const { Chart: ChartJS, ArcElement, Tooltip, Legend } = cj
        ChartJS.register(ArcElement, Tooltip, Legend)
        setChartLib({ Pie: rc.Pie })
        setChartLoadError(null)
      }catch(cErr){
        console.warn('Chart libs not available', cErr)
        setChartLib(null)
        setChartLoadError('Charts are not available (chart.js/react-chartjs-2 not installed). Install them to view charts.')
      }
      setShowSpendModal(true)
    }catch(err){
      console.error('Failed to fetch monthly-category', err)
      alert('Failed to fetch spend breakdown')
    }
  }

  // interactive drill-down: show subscriptions for a clicked category slice
  const [selectedCategoryItems, setSelectedCategoryItems] = useState([])
  const [selectedCategoryName, setSelectedCategoryName] = useState('')
  const [showCategoryDetail, setShowCategoryDetail] = useState(false)

  function onPieClick(evt, elements){
    try{
      if(!elements || elements.length === 0) return
      const idx = elements[0].index
      const cat = categoryBreakdown[idx]?.category
      if(!cat) return
      // filter current subscriptions (client-side) by category text
      const items = subscriptions.filter(s => (s.category || '').toString() === cat.toString())
      setSelectedCategoryName(cat)
      setSelectedCategoryItems(items)
      setShowCategoryDetail(true)
    }catch(e){
      console.error('pie click', e)
    }
  }

  return (
    <div className="dashboard">
      <header>
        <h2>Welcome, {user?.name}</h2>
        <button onClick={onLogout}>Logout</button>
      </header>

      <div className="main">
      <section className="left">
        <h3>Your Subscriptions</h3>
        <table>
          <thead><tr><th>ID</th><th>Category</th><th>Name</th><th>Amount</th><th>Next Due</th><th>Actions</th></tr></thead>
          <tbody>
            {subscriptions.map(s=> {
              let daysLeft = null
              if(s.next_due_date){
                const due = new Date(s.next_due_date)
                const now = new Date()
                const diff = Math.ceil((due - now) / (1000*60*60*24))
                daysLeft = diff
              }
              const endingSoon = typeof daysLeft === 'number' && daysLeft <= 15
              return (
                <tr key={s.id}>
                  <td>{s.id}</td>
                  <td>{s.category}</td>
                  <td>{s.name}</td>
                  <td>{s.amount}</td>
                  <td>{s.next_due_date ? <span className={endingSoon ? 'ending-soon-text' : ''}>{`${s.next_due_date} (${daysLeft}d)`}</span> : '—'}</td>
                  <td><button onClick={()=>delSub(s.id, s.name)}>Delete</button></td>
                </tr>
              )
            })}
          </tbody>
        </table>

        <h3>Add Subscription</h3>
        <form onSubmit={addSub}>
          <input placeholder="Name" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required />
          <input placeholder="Amount" value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})} required />
          <select value={form.category_id} onChange={e=>setForm({...form,category_id:e.target.value})} required>
            <option value="">Select category</option>
            {categories.map(c=> <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={form.billing_cycle} onChange={e=>setForm({...form,billing_cycle:e.target.value})}>
            <option>Monthly</option>
            <option>Annually</option>
          </select>
          <label style={{display:'block',marginTop:8}}>Start date</label>
          <input type="date" value={form.start_date} onChange={e=>setForm({...form,start_date:e.target.value})} />
          <button type="submit">Add</button>
        </form>

        <h3>Notifications</h3>
        <ul>
          {notifications.map(n=> <li key={n.id}>{n.type}: {n.message} ({new Date(n.date_sent).toLocaleString()})</li>)}
        </ul>
      </section>

      <section className="right">
        <h3>Analytics & Reports</h3>
        <div className="analytics-controls">
          {/* Simplified controls: only keep useful reports for users */}
          <button onClick={openMonthlySpend}>Monthly Spend</button>
        </div>
  <h4>SQL</h4>
  <pre>{analytics.sql}</pre>
        <h4>Results</h4>
        <table>
          <thead>
            <tr>
              {analytics.rows[0] && Object.keys(analytics.rows[0]).map(k=> <th key={k}>{k}</th>)}
            </tr>
          </thead>
          <tbody>
            {analytics.rows.map((r, idx)=> (
              <tr key={idx}>{Object.values(r).map((v,i)=> <td key={i}>{String(v)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </section>
      </div>
      {/* Modal: monthly spend breakdown */}
      {showSpendModal && (
        <div className="modal-backdrop" onClick={()=>setShowSpendModal(false)}>
          <div className="modal" onClick={e=>e.stopPropagation()}>
            <h3>Monthly spend by category</h3>
            {categoryBreakdown.length === 0 ? (
              <div>No data</div>
            ) : (
              <div style={{width:360}}>
                {chartLib && chartLib.Pie ? (
                  <chartLib.Pie
                    data={{
                      labels: categoryBreakdown.map(r=>r.category),
                      datasets: [{ data: categoryBreakdown.map(r=>Number(r.estimated_monthly_spend)), backgroundColor: [
                        '#ff6384','#36a2eb','#ffcd56','#4bc0c0','#9966ff','#ff9f40','#c9cbcf'
                      ] }]
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { position: 'bottom' } }
                    }}
                    onClick={(evt, elements) => onPieClick(evt, elements)}
                  />
                ) : (
                  <div style={{padding:12}}>
                    {chartLoadError ? <div style={{color:'#b00020'}}>{chartLoadError}</div> : <div>Charts unavailable — showing raw data below.</div>}
                  </div>
                )}
                <ul>
                  {categoryBreakdown.map(c => {
                    const amt = Number(c.estimated_monthly_spend)
                    const total = categoryBreakdown.reduce((s, r)=> s + Number(r.estimated_monthly_spend), 0)
                    const pct = total > 0 ? ((amt/total)*100).toFixed(1) : '0.0'
                    return <li key={c.category}>{c.category}: ${amt.toFixed(2)} ({pct}%)</li>
                  })}
                </ul>
              </div>
            )}
            <div style={{marginTop:12}}><button onClick={()=>setShowSpendModal(false)}>Close</button></div>
          </div>
        </div>
      )}
      
      {/* Category detail modal shown when a pie slice is clicked */}
      {showCategoryDetail && (
        <div className="modal-backdrop" onClick={()=>setShowCategoryDetail(false)}>
          <div className="modal" onClick={e=>e.stopPropagation()}>
            <h3>Subscriptions in {selectedCategoryName}</h3>
            {selectedCategoryItems.length === 0 ? (
              <div style={{padding:12}}>No subscriptions found in this category for your account.</div>
            ) : (
              <table style={{width:'100%',marginTop:8}}>
                <thead><tr><th>Name</th><th>Amount</th><th>Billing</th><th>Next Due</th></tr></thead>
                <tbody>
                  {selectedCategoryItems.map(s => (
                    <tr key={s.id}><td>{s.name}</td><td>${Number(s.amount).toFixed(2)}</td><td>{s.billing_cycle}</td><td>{s.next_due_date||'—'}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
            <div style={{marginTop:12}}><button onClick={()=>setShowCategoryDetail(false)}>Close</button></div>
          </div>
        </div>
      )}
    </div>
  )
}
