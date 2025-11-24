const pool = require('../config/db.config');

module.exports = {
  getAll: async () => {
    const [rows] = await pool.query('SELECT id, name FROM categories ORDER BY name');
    return rows;
  },

  create: async (name) => {
    const [result] = await pool.query('INSERT INTO categories (name) VALUES (?)', [name]);
    return { id: result.insertId, name };
  },

  update: async (id, name) => {
    const [res] = await pool.query('UPDATE categories SET name = ? WHERE id = ?', [name, id]);
    return res.affectedRows > 0;
  },

  delete: async (id) => {
    const [res] = await pool.query('DELETE FROM categories WHERE id = ?', [id]);
    return res.affectedRows > 0;
  }
};
