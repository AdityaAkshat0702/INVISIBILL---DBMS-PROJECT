/* Seed script for Invisibill
   - Connects to DB using environment variables
   - Hashes example passwords and inserts sample users, categories, subscriptions, payments, notifications
   Usage: node db/seed.js
*/

const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');
require('dotenv').config();

const DB_HOST = process.env.DB_HOST || '127.0.0.1';
const DB_USER = process.env.DB_USER || 'root';
const DB_PASS = process.env.DB_PASS || '';
const DB_NAME = process.env.DB_NAME || 'invisibill';
const DB_PORT = process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 3306;

async function waitUntilUp(retries = 10, ms = 2000) {
  for (let i = 0; i < retries; i++) {
    try {
      const conn = await mysql.createConnection({ host: DB_HOST, user: DB_USER, password: DB_PASS, database: DB_NAME, port: DB_PORT });
      await conn.end();
      return;
    } catch (err) {
      console.log('Waiting for DB...', i + 1);
      await new Promise((r) => setTimeout(r, ms));
    }
  }
  throw new Error('DB not available');
}

async function run() {
  await waitUntilUp();
  const pool = await mysql.createPool({ host: DB_HOST, user: DB_USER, password: DB_PASS, database: DB_NAME, port: DB_PORT, connectionLimit: 5 });
  try {
    // Categories (expanded list for demo)
    await pool.query("INSERT IGNORE INTO categories (id, name) VALUES \
      (1, 'Entertainment'), \
      (2, 'Productivity'), \
      (3, 'Utilities'), \
      (4, 'Education'), \
      (5, 'Finance'), \
      (6, 'OTT / Streaming'), \
      (7, 'Lifestyle'), \
      (8, 'Medical'), \
      (9, 'Gym / Fitness'), \
      (10, 'Food & Dining'), \
      (11, 'Travel'), \
      (12, 'Telecom'), \
      (13, 'Insurance'), \
      (14, 'Shopping'), \
      (15, 'Subscriptions Misc')");

    // Users (hash passwords)
    const users = [
      { first_name: 'Alex', last_name: 'Rao', name: 'Alex Rao', email: 'alex.rao@mail.com', password: 'Password123!' },
      { first_name: 'Bhavana', last_name: 'Singh', name: 'Bhavana Singh', email: 'bhavana.s@mail.com', password: 'Password123!' },
      { first_name: 'Chris', last_name: 'David', name: 'Chris David', email: 'chris.d@mail.com', password: 'Password123!' }
    ];

    // Add a dedicated admin account for demo (use a different email than the seeded users)
    users.push({ first_name: 'Site', last_name: 'Admin', name: 'Site Admin', email: 'admin@invisibill.local', password: 'AdminPass123!' });

    for (const u of users) {
      const hashed = await bcrypt.hash(u.password, 10);
      await pool.query('INSERT IGNORE INTO users (first_name, last_name, name, email, password) VALUES (?, ?, ?, ?, ?)', [u.first_name, u.last_name, u.name, u.email, hashed]);
    }

    // Map user emails to ids
    const [rows] = await pool.query('SELECT id, email FROM users WHERE email IN (?, ?, ?)', users.map(u => u.email));
    const idByEmail = Object.fromEntries(rows.map(r => [r.email, r.id]));

    // Subscriptions
    // More varied demo subscriptions (less monotonous seed)
    const subs = [
      { user_email: 'alex.rao@mail.com', category_id: 2, name: 'Adobe Creative Cloud', amount: 52.99, billing_cycle: 'Monthly', next_due_date: '2025-11-20', status: 'Active' },
      { user_email: 'alex.rao@mail.com', category_id: 1, name: 'Netflix Premium', amount: 19.99, billing_cycle: 'Monthly', next_due_date: '2025-11-15', status: 'Active' },
      { user_email: 'bhavana.s@mail.com', category_id: 3, name: 'Cloud Storage Pro', amount: 120.00, billing_cycle: 'Annually', next_due_date: '2026-03-01', status: 'Active' },
      { user_email: 'bhavana.s@mail.com', category_id: 2, name: 'Microsoft 365 Personal', amount: 69.99, billing_cycle: 'Annually', next_due_date: '2026-02-10', status: 'Active' },
      { user_email: 'chris.d@mail.com', category_id: 1, name: 'Spotify Family', amount: 16.99, billing_cycle: 'Monthly', next_due_date: '2025-11-10', status: 'Active' },
      { user_email: 'chris.d@mail.com', category_id: 1, name: 'Hulu (No Ads)', amount: 12.99, billing_cycle: 'Monthly', next_due_date: '2025-11-25', status: 'Active' }
    ];

    for (const s of subs) {
      const uid = idByEmail[s.user_email];
      if (!uid) continue;
      // map category_id to text (keeps compatibility with code expecting a `category` string column)
      const categoryMap = {1: 'Entertainment', 2: 'Productivity', 3: 'Utilities', 4: 'Education', 5: 'Finance'};
      const categoryText = categoryMap[s.category_id] || null;
      // avoid duplicate seed inserts by checking for an existing subscription with same user and name
      try {
        const [existing] = await pool.query('SELECT id FROM subscriptions WHERE user_id = ? AND name = ? LIMIT 1', [uid, s.name]);
        if (existing && existing.length > 0) {
          // already present, skip
          continue;
        }
      } catch (chkErr) {
        console.warn('Could not check existing subscription', chkErr);
      }

      await pool.query('INSERT INTO subscriptions (user_id, category_id, category, name, amount, billing_cycle, next_due_date, status, start_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_DATE())', [uid, s.category_id, categoryText, s.name, s.amount, s.billing_cycle, s.next_due_date, s.status]);
    }

    // Payment records (simple)
    await pool.query("INSERT IGNORE INTO payment_records (subscription_id, payment_date, amount_paid, payment_mode) VALUES (1, '2025-09-20', 52.99, 'Credit Card')");

    // Notifications
    const alexId = idByEmail['alex.rao@mail.com'];
    if (alexId) {
      await pool.query('INSERT INTO notifications (user_id, subscription_id, type, message) VALUES (?, NULL, ?, ?)', [alexId, 'Welcome', 'Welcome to InvisiBill!']);
    }

    // Add is_admin column if missing and make Alex an admin for demo
    try {
      await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin TINYINT(1) DEFAULT 0");
    } catch (aErr) {
      console.error('Could not add is_admin column (non-critical)', aErr);
    }

    // Ensure dedicated admin account exists and set admin flags correctly
    try {
      const adminEmail = 'admin@invisibill.local';
      if (idByEmail[adminEmail]) {
        await pool.query('UPDATE users SET is_admin = 1 WHERE email = ?', [adminEmail]);
      } else {
        // insert admin if missing
        const hashedAdmin = await bcrypt.hash('AdminPass123!', 10);
        await pool.query('INSERT IGNORE INTO users (first_name, last_name, name, email, password, is_admin) VALUES (?, ?, ?, ?, ?, 1)', ['Site', 'Admin', 'Site Admin', adminEmail, hashedAdmin]);
        const [newRow] = await pool.query('SELECT id FROM users WHERE email = ?', [adminEmail]);
        if (newRow && newRow[0]) idByEmail[adminEmail] = newRow[0].id;
      }

      // Explicitly demote Alex if present (make him a normal user)
      if (idByEmail['alex.rao@mail.com']) {
        await pool.query('UPDATE users SET is_admin = 0 WHERE email = ?', ['alex.rao@mail.com']);
      }
      console.log('Admin account ensured (admin@invisibill.local). Alex demoted if present.');
    } catch (aErr) {
      console.error('Could not add is_admin column (non-critical)', aErr);
    }
    // Create trigger to auto-insert notifications after subscription insert
    try {
      await pool.query('DROP TRIGGER IF EXISTS after_subscription_insert');
      const createTrigger = `
      CREATE TRIGGER after_subscription_insert
      AFTER INSERT ON subscriptions
      FOR EACH ROW
      BEGIN
        IF NEW.amount > 50 THEN
          INSERT INTO notifications (user_id, subscription_id, type, message) VALUES (NEW.user_id, NEW.id, 'Tier 1 Alert', CONCAT('HIGH-COST: ', NEW.name));
        ELSEIF NEW.amount >= 10 AND NEW.amount <= 50 THEN
          INSERT INTO notifications (user_id, subscription_id, type, message) VALUES (NEW.user_id, NEW.id, 'Tier 2 Alert', CONCAT('MEDIUM-COST: ', NEW.name));
        ELSE
          INSERT INTO notifications (user_id, subscription_id, type, message) VALUES (NEW.user_id, NEW.id, 'Tier 3 Alert', CONCAT('LOW-COST: ', NEW.name));
        END IF;
      END`;
      await pool.query(createTrigger);
      console.log('Trigger after_subscription_insert created');
    } catch (tErr) {
      console.error('Trigger creation error', tErr);
    }

    // Add a generated normalized name column and unique index to prevent duplicate subscriptions per user
    try {
      // Add a stored generated column `name_normalized` which is indexable
      await pool.query("ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS name_normalized VARCHAR(255) GENERATED ALWAYS AS (LOWER(TRIM(name))) STORED");
      // Create a unique index on (user_id, name_normalized) to prevent duplicates
      try {
        await pool.query('CREATE UNIQUE INDEX ux_user_subscription_name ON subscriptions (user_id, name_normalized)');
      } catch (idxErr) {
        // index may already exist or creation may fail on older MySQL versions - ignore
        console.log('Could not create unique index (may already exist or MySQL version mismatch)', idxErr.message || idxErr);
      }
      console.log('Ensured normalized name column and unique index on subscriptions');
    } catch (genErr) {
      console.error('Could not ensure normalized name column / index (non-critical)', genErr.message || genErr);
    }

    console.log('Seeding finished');
    // Create audit_logs table for admin audit trail
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS audit_logs (
          id INT PRIMARY KEY AUTO_INCREMENT,
          actor_id INT,
          action VARCHAR(100) NOT NULL,
          target_type VARCHAR(50),
          target_id VARCHAR(50),
          details TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
        ) ENGINE=InnoDB;
      `);
      console.log('audit_logs table ensured');
    } catch(auditErr){
      console.error('Could not create audit_logs table', auditErr)
    }
  } catch (err) {
    console.error('Seeding error', err);
  } finally {
    await pool.end();
  }
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
