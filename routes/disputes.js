const express = require('express');
const { getDbSync } = require('../database');
const { generateId } = require('../utils/helpers');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.post('/', authenticate, (req, res) => {
  try {
    const db = getDbSync();
    const { order_id, reason, description } = req.body;
    if (!order_id || !reason) return res.status(400).json({ error: 'order_id and reason required' });

    const order = db.prepare('SELECT * FROM orders WHERE id = ? AND (buyer_id = ? OR seller_id = ?)').get(order_id, req.user.id, req.user.id);
    if (!order) return res.status(404).json({ error: 'Not found' });

    const id = generateId();
    db.prepare('INSERT INTO disputes (id, order_id, raised_by, reason, description) VALUES (?, ?, ?, ?, ?)').run(id, order_id, req.user.id, reason, description || null);
    db.prepare("UPDATE orders SET status = 'disputed' WHERE id = ?").run(order_id);
    res.status(201).json({ id, message: 'Dispute raised' });
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

router.get('/my', authenticate, (req, res) => {
  try {
    const db = getDbSync();
    res.json(db.prepare('SELECT d.*, o.order_number FROM disputes d JOIN orders o ON d.order_id = o.id WHERE d.raised_by = ? ORDER BY d.created_at DESC').all(req.user.id));
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

module.exports = router;
