import React, { useState } from 'react'
import axios from 'axios'

export default function Login({ onLogin }){
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [adminMode, setAdminMode] = useState(false)
  const tabActive = { padding: '8px 12px', border: '1px solid #cfd8e3', background: '#ffffff', cursor: 'pointer', borderBottom: '3px solid #2b6cb0' }
  const tabInactive = { padding: '8px 12px', border: '1px solid #eee', background: '#f8fafc', cursor: 'pointer' }

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    try{
      if(mode === 'login'){
        const endpoint = adminMode ? '/api/auth/admin-login' : '/api/auth/login'
        const res = await axios.post(endpoint, { email, password })
        onLogin(res.data.token, res.data.user)
      } else {
        // registration is user-only (no admin via frontend)
        const res = await axios.post('/api/auth/register', { name, email, password })
        alert('Registered. Please login')
        setMode('login')
      }
    } catch (err){
      const msg = err.response?.data?.message || err.message
      // Provide clearer guidance when using the wrong login type
      if(msg && msg.toLowerCase().includes('admin') && !adminMode){
        setError(msg + ' — try toggling "Admin login" or use the admin login page.')
      } else if(msg && msg.toLowerCase().includes('admin') && adminMode){
        setError(msg + ' — ensure you are using an admin email.')
      } else {
        setError(msg)
      }
    }
  }

  return (
    <div className="auth-outer">
      <div className="auth-card">
        <div className="brand">
          <h1>Invisibill</h1>
          <p className="tag">Subscription management — Demo</p>
        </div>

        <form onSubmit={submit} className="auth-form">
          <h2>{mode === 'login' ? (adminMode ? 'Admin Sign in' : 'Sign in') : 'Create account'}</h2>
          {mode === 'register' && <input placeholder="Full name" value={name} onChange={e=>setName(e.target.value)} required />}
          <input placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} type="email" required />
          <input placeholder="Password" value={password} onChange={e=>setPassword(e.target.value)} type="password" required />
          <button type="submit">{mode === 'login' ? (adminMode ? 'Admin Login' : 'User Login') : 'Create account'}</button>
        </form>

        <div className="auth-actions">
          {mode === 'login' && (
            <div style={{display:'flex',gap:8,marginBottom:8}}>
              <button type="button" onClick={()=>setAdminMode(false)} style={adminMode ? tabInactive : tabActive}>User</button>
              <button type="button" onClick={()=>setAdminMode(true)} style={adminMode ? tabActive : tabInactive}>Admin</button>
            </div>
          )}
          <div className="switch-link">
            {mode === 'login' ? (
              <span>Don't have an account? <a href="#" onClick={(e)=>{e.preventDefault(); setMode('register')}}>Register</a></span>
            ) : (
              <span>Have an account? <a href="#" onClick={(e)=>{e.preventDefault(); setMode('login')}}>Login</a></span>
            )}
          </div>
        </div>

        {error && <div className="error">{error}</div>}

        <div className="footer-note">Use seeded accounts: alex.rao@mail.com / Password123!</div>
      </div>
    </div>
  )
}
