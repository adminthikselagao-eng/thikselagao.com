const express = require('express');
const { getDbSync } = require('../database');
const { generateId } = require('../utils/helpers');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.post('/', authenticate, (req, res) => {
  try {
    const db = getDbSync();
    const { order_id, rating, title, comment } = req.body;
    if (!order_id || !rating) return res.status(400).json({ error: 'order_id and rating required' });

    const order = db.prepare('SELECT * FROM orders WHERE id = ? AND (buyer_id = ? OR seller_id = ?)').get(order_id, req.user.id, req.user.id);
    if (!order) return res.status(404).json({ error: 'Not found' });

    const revieweeId = req.user.id === order.buyer_id ? order.seller_id : order.buyer_id;
    const existing = db.prepare('SELECT id FROM reviews WHERE order_id = ? AND reviewer_id = ?').get(order_id, req.user.id);
    if (existing) return res.status(409).json({ error: 'Already reviewed' });

    const id = generateId();
    db.prepare('INSERT INTO reviews (id, order_id, reviewer_id, reviewee_id, rating, title, comment) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, order_id, req.user.id, revieweeId, rating, title || null, comment || null);

    const avgRating = db.prepare('SELECT AVG(rating) as avg, COUNT(*) as count FROM reviews WHERE reviewee_id = ?').get(revieweeId);
    if (avgRating.avg) {
      db.prepare('UPDATE seller_profiles SET rating = ?, total_reviews = ? WHERE user_id = ?').run(Math.round(avgRating.avg * 10) / 10, avgRating.count, revieweeId);
    }
    res.status(201).json({ id, message: 'Review submitted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

router.get('/user/:userId', (req, res) => {
  try {
    const db = getDbSync();
    res.json(db.prepare('SELECT r.*, u.full_name as reviewer_name, u.company_name as reviewer_company FROM reviews r LEFT JOIN users u ON r.reviewer_id = u.id WHERE r.reviewee_id = ? ORDER BY r.created_at DESC').all(req.params.userId));
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

module.exports = router;
