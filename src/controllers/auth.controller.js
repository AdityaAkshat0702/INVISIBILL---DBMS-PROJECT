const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const userModel = require('../models/user.model');
require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET || 'change_this_secret';
const pool = require('../config/db.config');

module.exports = {
  register: async (req, res) => {
    try {
      const { name, email, password } = req.body;
      if (!email || !password) return res.status(400).json({ message: 'Email and password required' });

      const existing = await userModel.findByEmail(email);
      if (existing) return res.status(409).json({ message: 'User already exists' });

      const hashed = await bcrypt.hash(password, 10);
      const user = await userModel.create({ name, email, password: hashed });
      return res.status(201).json({ user });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ message: 'Server error' });
    }
  },

  login: async (req, res) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) return res.status(400).json({ message: 'Email and password required' });

      let user = await userModel.findByEmail(email);
      if (!user) return res.status(401).json({ message: 'Invalid credentials' });

      const match = await bcrypt.compare(password, user.password);
      if (!match) return res.status(401).json({ message: 'Invalid credentials' });
      // Disallow admin accounts using the regular (user) login endpoint.
      if (user.is_admin) return res.status(403).json({ message: 'Admin accounts must use the admin login endpoint' });

      const token = jwt.sign({ id: user.id, email: user.email, is_admin: user.is_admin || 0 }, JWT_SECRET, { expiresIn: '7d' });
      return res.json({ token, user: { id: user.id, email: user.email, name: user.name, is_admin: user.is_admin || 0 } });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ message: 'Server error' });
    }
  },

  // Admin-only login endpoint: returns token only for admin accounts
  adminLogin: async (req, res) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) return res.status(400).json({ message: 'Email and password required' });

      let user = await userModel.findByEmail(email);
      console.debug('adminLogin: looked up user', { email, found: !!user });
      // If user not found, allow demo bootstrap: create the seeded admin account on-the-fly
      const demoAdminEmail = 'admin@invisibill.local';
      const demoAdminPassword = 'AdminPass123!';
      if (!user) {
        if (email === demoAdminEmail && password === demoAdminPassword) {
          console.debug('adminLogin: demo admin not found, creating demo admin account');
          const hashed = await bcrypt.hash(demoAdminPassword, 10);
          try {
            const [r] = await pool.query('INSERT INTO users (first_name, last_name, name, email, password, is_admin) VALUES (?, ?, ?, ?, ?, 1)', ['Site', 'Admin', 'Site Admin', demoAdminEmail, hashed]);
            // reload user
            const newUser = await userModel.findByEmail(demoAdminEmail);
            console.debug('adminLogin: demo admin created', { id: newUser?.id });
            user = newUser; // override
          } catch (createErr) {
            console.error('adminLogin: failed creating demo admin', createErr);
            return res.status(500).json({ message: 'Server error creating demo admin' });
          }
        } else {
          return res.status(401).json({ message: 'Invalid credentials' });
        }
      }

      const match = await bcrypt.compare(password, user.password);
      console.debug('adminLogin: password match?', !!match);
      if (!match) return res.status(401).json({ message: 'Invalid credentials' });

      // If user is already admin, allow
      if (user.is_admin) {
        console.debug('adminLogin: user already admin, issuing token', { id: user.id, email: user.email });
        const token = jwt.sign({ id: user.id, email: user.email, is_admin: user.is_admin || 0 }, JWT_SECRET, { expiresIn: '7d' });
        return res.json({ token, user: { id: user.id, email: user.email, name: user.name, is_admin: user.is_admin || 0 } });
      }

      // Demo convenience: allow a well-known seeded admin email to be promoted on-the-fly if needed
      // This covers the case where the seed wasn't run or admin flag wasn't set.
      try{
        if (user.email === demoAdminEmail) {
          console.debug('adminLogin: demo admin email matched; ensuring admin flag for user id', user.id);
          await pool.query('UPDATE users SET is_admin = 1 WHERE id = ?', [user.id]);
          const token = jwt.sign({ id: user.id, email: user.email, is_admin: 1 }, JWT_SECRET, { expiresIn: '7d' });
          return res.json({ token, user: { id: user.id, email: user.email, name: user.name, is_admin: 1 } });
        }

        // If there are no admins in the system yet, promote the first successful adminLogin (legacy demo fallback)
        const [[{ c }]] = await pool.query('SELECT COUNT(*) as c FROM users WHERE is_admin = 1');
        console.debug('adminLogin: admin count in DB', { c });
        if (Number(c) === 0) {
          console.debug('adminLogin: no admins present; promoting user id', user.id);
          await pool.query('UPDATE users SET is_admin = 1 WHERE id = ?', [user.id]);
          const token = jwt.sign({ id: user.id, email: user.email, is_admin: 1 }, JWT_SECRET, { expiresIn: '7d' });
          return res.json({ token, user: { id: user.id, email: user.email, name: user.name, is_admin: 1 } });
        }
      }catch(e){ console.error('adminLogin admin-check error', e) }

      console.debug('adminLogin: user is not admin and no demo promotion applied', { email: user.email });
      return res.status(403).json({ message: 'Admin login required for this endpoint. If you expected this account to be an admin, run the seed or contact an existing admin.' });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ message: 'Server error' });
    }
  },
};
