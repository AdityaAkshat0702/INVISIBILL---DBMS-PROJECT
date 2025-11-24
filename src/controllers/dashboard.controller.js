const dashboardModel = require('../models/dashboard.model');

module.exports = {
  byCategory: async (req, res) => {
    try {
      const userId = req.user.id;
      const rows = await dashboardModel.getSpendByCategory(userId);
      return res.json({ byCategory: rows });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ message: 'Server error' });
    }
  },

  monthlyTotals: async (req, res) => {
    try {
      const userId = req.user.id;
      const rows = await dashboardModel.getMonthlyTotals(userId);
      return res.json({ monthly: rows });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ message: 'Server error' });
    }
  },
};
