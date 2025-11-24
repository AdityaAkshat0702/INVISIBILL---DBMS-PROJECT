const express = require('express');
const router = express.Router();
const categoryModel = require('../models/category.model');
const checkAuth = require('../middleware/checkAuth');
const checkAdmin = require('../middleware/checkAdmin');
const audit = require('../utils/audit');

// Public: list categories
router.get('/', async (req, res) => {
  try {
    const cats = await categoryModel.getAll();
    res.json({ categories: cats });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin routes for managing categories
router.post('/', checkAuth, checkAdmin, async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) return res.status(400).json({ message: 'Name required' });
    const created = await categoryModel.create(name);
    await audit.record(req.user.id, 'create_category', 'category', created.id, `created category ${name}`);
    return res.status(201).json({ category: created });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

router.put('/:id', checkAuth, checkAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { name } = req.body;
    if (!name) return res.status(400).json({ message: 'Name required' });
    const ok = await categoryModel.update(id, name);
    if (!ok) return res.status(404).json({ message: 'Not found' });
    await audit.record(req.user.id, 'update_category', 'category', id, `renamed category ${id} -> ${name}`);
    return res.json({ success: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/:id', checkAuth, checkAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const ok = await categoryModel.delete(id);
    if (!ok) return res.status(404).json({ message: 'Not found' });
    await audit.record(req.user.id, 'delete_category', 'category', id, `deleted category ${id}`);
    return res.json({ success: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
