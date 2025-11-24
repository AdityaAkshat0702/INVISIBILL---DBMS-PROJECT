const pool = require('../config/db.config');

module.exports = {
  // Example: sum of subscription amounts grouped by category for a user
  getSpendByCategory: async (userId) => {
    const [rows] = await pool.query(
      'SELECT category, SUM(amount) as total FROM subscriptions WHERE user_id = ? GROUP BY category',
      [userId]
    );
    return rows;
  },

  // Example: monthly totals (very simple - assumes start_date exists)
  getMonthlyTotals: async (userId) => {
    const [rows] = await pool.query(
      `SELECT DATE_FORMAT(start_date, '%Y-%m') as month, SUM(amount) as total
       FROM subscriptions WHERE user_id = ? GROUP BY month ORDER BY month DESC`,
      [userId]
    );
    return rows;
  },
};
