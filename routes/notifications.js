const express = require('express');
const { getDbSync } = require('../database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, (req, res) => {
  try {
    const db = getDbSync();
    const { unread_only } = req.query;
    let query = 'SELECT * FROM notifications WHERE user_id = ?';
    const params = [req.user.id];
    if (unread_only === 'true') query += ' AND is_read = 0';
    query += ' ORDER BY created_at DESC LIMIT 50';
    const notifications = db.prepare(query).all(...params);
    const unread_count = db.prepare('SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0').get(req.user.id).count;
    res.json({ notifications, unread_count });
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

router.put('/:id/read', authenticate, (req, res) => {
  try {
    const db = getDbSync();
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
    res.json({ message: 'Read' });
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

router.put('/read-all', authenticate, (req, res) => {
  try {
    const db = getDbSync();
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
    res.json({ message: 'All read' });
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

module.exports = router;
