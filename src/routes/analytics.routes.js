const express = require('express');
const router = express.Router();
const pool = require('../config/db.config');
const jwt = require('jsonwebtoken');
const JWT_SECRET = process.env.JWT_SECRET || 'change_this_secret';

// GET /api/analytics/:type
// type: inner, left, right, natural, full, cross, monthly
router.get('/:type', async (req, res) => {
  const { type } = req.params;
  try {
    let sql, rows;
    switch (type) {
      case 'inner':
        sql = `SELECT s.id AS subscription_id, s.name AS subscription_name, s.amount,
                      u.id AS user_id, u.name AS user_name, u.email
               FROM subscriptions s
               INNER JOIN users u ON s.user_id = u.id
               ORDER BY s.id`;
        [rows] = await pool.query(sql);
        break;

      case 'left':
        sql = `SELECT s.id, s.name, s.amount, IFNULL(SUM(pr.amount_paid), 0) AS total_paid
               FROM subscriptions s
               LEFT JOIN payment_records pr ON pr.subscription_id = s.id
               GROUP BY s.id, s.name, s.amount
               ORDER BY s.id`;
        [rows] = await pool.query(sql);
        break;

      case 'right':
        // Emulate RIGHT JOIN by flipping tables (MySQL supports RIGHT JOIN but we'll show example)
        sql = `SELECT pr.subscription_id, pr.payment_date, pr.amount_paid, s.name AS subscription_name
               FROM payment_records pr
               RIGHT JOIN subscriptions s ON pr.subscription_id = s.id`;
        [rows] = await pool.query(sql);
        break;

      case 'natural':
        // Cautionary example; use only if there are same-named columns
        sql = `SELECT * FROM subscriptions NATURAL JOIN categories LIMIT 50`;
        [rows] = await pool.query(sql);
        break;

      case 'full':
        // Emulate FULL OUTER JOIN with UNION of LEFT and RIGHT
        sql = `SELECT u.id AS user_id, s.id AS subscription_id, u.name AS user_name, s.name AS subscription_name
               FROM users u LEFT JOIN subscriptions s ON u.id = s.user_id
               UNION
               SELECT u.id AS user_id, s.id AS subscription_id, u.name AS user_name, s.name AS subscription_name
               FROM users u RIGHT JOIN subscriptions s ON u.id = s.user_id`;
        [rows] = await pool.query(sql);
        break;

      case 'cross':
        sql = `SELECT c.name AS category, 'PROMO5' AS promo_code FROM categories c LIMIT 20`;
        [rows] = await pool.query(sql);
        break;

      case 'monthly':
        {
          // allow optional user-scoping if a valid token is provided (for user dashboard)
          let userId = null;
          try{
            const auth = req.headers.authorization || req.query.token;
            if(auth){
              const token = auth.startsWith('Bearer ') ? auth.split(' ')[1] : auth;
              const payload = jwt.verify(token, JWT_SECRET);
              userId = payload.id;
            }
          }catch(e){ /* ignore token errors and fall back to global */ }

          sql = `SELECT u.id, u.name,
                         SUM(CASE WHEN s.billing_cycle = 'Monthly' THEN s.amount WHEN s.billing_cycle = 'Annually' THEN s.amount/12 ELSE 0 END) AS estimated_monthly_spend
                 FROM users u
                 JOIN subscriptions s ON s.user_id = u.id
                 WHERE s.status = 'Active' ${userId ? ' AND s.user_id = ? ' : ''}
                 GROUP BY u.id, u.name
                 ORDER BY estimated_monthly_spend DESC`;
          if(userId) [rows] = await pool.query(sql, [userId]); else [rows] = await pool.query(sql);
        }
        break;

      case 'monthly-category':
        // sum estimated monthly spend per category (using category if present, else category_id lookup)
        {
          let userId = null;
          try{
            const auth = req.headers.authorization || req.query.token;
            if(auth){
              const token = auth.startsWith('Bearer ') ? auth.split(' ')[1] : auth;
              const payload = jwt.verify(token, JWT_SECRET);
              userId = payload.id;
            }
          }catch(e){ }

          sql = `
            SELECT COALESCE(s.category, c.name, 'Uncategorized') AS category,
                   SUM(CASE WHEN s.billing_cycle = 'Monthly' THEN s.amount WHEN s.billing_cycle = 'Annually' THEN s.amount/12 ELSE 0 END) AS estimated_monthly_spend
            FROM subscriptions s
            LEFT JOIN categories c ON s.category_id = c.id
            WHERE s.status = 'Active' ${userId ? ' AND s.user_id = ? ' : ''}
            GROUP BY COALESCE(s.category, c.name, 'Uncategorized')
            ORDER BY estimated_monthly_spend DESC
          `;
          if(userId) [rows] = await pool.query(sql, [userId]); else [rows] = await pool.query(sql);
        }
        break;

      default:
        return res.status(400).json({ message: 'Unknown analytics type' });
    }

    return res.json({ sql, rows });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
