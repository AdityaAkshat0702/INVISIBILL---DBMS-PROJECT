const pool = require('../config/db.config');

module.exports = {
  record: async (actor_id, action, target_type = null, target_id = null, details = null) => {
    try {
      await pool.query('INSERT INTO audit_logs (actor_id, action, target_type, target_id, details) VALUES (?, ?, ?, ?, ?)', [actor_id || null, action, target_type, target_id ? String(target_id) : null, details]);
    } catch (err) {
      console.error('audit record error', err);
    }
  }
}
