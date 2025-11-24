const pool = require('../config/db.config');

module.exports = {
  getByUserId: async (userId) => {
    const [rows] = await pool.query('SELECT * FROM subscriptions WHERE user_id = ?', [userId]);
    return rows;
  },
  create: async ({ user_id, name, amount, category, category_id, billing_cycle, start_date, next_due_date, recurrence, status }) => {
    // Normalize name for comparison
    const normalized = name ? name.toString().trim().toLowerCase() : '';
    try {
      // check for existing subscription with same user and normalized name
      const [existing] = await pool.query('SELECT * FROM subscriptions WHERE user_id = ? AND LOWER(TRIM(name)) = ? LIMIT 1', [user_id, normalized]);
      if (existing && existing.length > 0) {
        // return existing subscription and indicate it was not newly created
        return { created: false, subscription: existing[0] };
      }

      const [result] = await pool.query(
        'INSERT INTO subscriptions (user_id, category_id, category, name, amount, billing_cycle, start_date, next_due_date, recurrence, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [user_id, category_id || null, category || null, name, amount, billing_cycle || 'Monthly', start_date || null, next_due_date || null, recurrence || null, status || 'Active']
      );

      const newSub = { id: result.insertId, user_id, category_id, category, name, amount, billing_cycle, start_date, next_due_date, recurrence, status };
      return { created: true, subscription: newSub };
    } catch (err) {
      // handle duplicate key race condition (unique index) gracefully
      if (err && err.code === 'ER_DUP_ENTRY') {
        const [existing2] = await pool.query('SELECT * FROM subscriptions WHERE user_id = ? AND LOWER(TRIM(name)) = ? LIMIT 1', [user_id, normalized]);
        if (existing2 && existing2.length > 0) return { created: false, subscription: existing2[0] };
      }
      throw err;
    }
  },

  deleteById: async (id, userId) => {
    const [result] = await pool.query('DELETE FROM subscriptions WHERE id = ? AND user_id = ?', [id, userId]);
    return result.affectedRows > 0;
  },
};
