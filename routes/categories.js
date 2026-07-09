const express = require('express');
const { getDbSync } = require('../database');
const { generateId } = require('../utils/helpers');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', (req, res) => {
  try {
    const db = getDbSync();
    const categories = db.prepare('SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order, name').all();
    const map = {};
    const roots = [];
    categories.forEach(c => { map[c.id] = { ...c, children: [] }; });
    categories.forEach(c => {
      if (c.parent_id && map[c.parent_id]) {
        map[c.parent_id].children.push(map[c.id]);
      } else {
        roots.push(map[c.id]);
      }
    });
    res.json(roots);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

router.get('/flat', (req, res) => {
  try {
    const db = getDbSync();
    const categories = db.prepare('SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order, name').all();
    res.json(categories);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

router.post('/', authenticate, authorize('admin'), (req, res) => {
  try {
    const db = getDbSync();
    const { name, slug, parent_id, icon, description, sort_order } = req.body;
    if (!name || !slug) return res.status(400).json({ error: 'Name and slug required' });
    const id = generateId();
    db.prepare('INSERT INTO categories (id, name, slug, parent_id, icon, description, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, name, slug, parent_id || null, icon || null, description || null, sort_order || 0);
    res.status(201).json({ id, name, slug });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create category' });
  }
});

module.exports = router;
