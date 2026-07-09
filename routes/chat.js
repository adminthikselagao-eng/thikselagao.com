const express = require('express');
const { getDbSync } = require('../database');
const { generateId } = require('../utils/helpers');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.post('/conversation', authenticate, (req, res) => {
  try {
    const db = getDbSync();
    const { participant_id, requirement_id } = req.body;
    if (!participant_id) return res.status(400).json({ error: 'participant_id required' });

    let conversation = db.prepare('SELECT * FROM conversations WHERE ((participant1_id = ? AND participant2_id = ?) OR (participant1_id = ? AND participant2_id = ?))').get(req.user.id, participant_id, participant_id, req.user.id);

    if (!conversation) {
      const cid = generateId();
      db.prepare('INSERT INTO conversations (id, requirement_id, participant1_id, participant2_id) VALUES (?, ?, ?, ?)').run(cid, requirement_id || null, req.user.id, participant_id);
      conversation = { id: cid, requirement_id, participant1_id: req.user.id, participant2_id: participant_id };
    }
    res.json(conversation);
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

router.get('/conversations', authenticate, (req, res) => {
  try {
    const db = getDbSync();
    const conversations = db.prepare("SELECT c.*, CASE WHEN c.participant1_id = ? THEN u2.full_name ELSE u1.full_name END as other_name, CASE WHEN c.participant1_id = ? THEN u2.company_name ELSE u1.company_name END as other_company, CASE WHEN c.participant1_id = ? THEN c.participant2_id ELSE c.participant1_id END as other_id, r.title as requirement_title FROM conversations c LEFT JOIN users u1 ON c.participant1_id = u1.id LEFT JOIN users u2 ON c.participant2_id = u2.id LEFT JOIN requirements r ON c.requirement_id = r.id WHERE c.participant1_id = ? OR c.participant2_id = ? ORDER BY c.last_message_at DESC").all(req.user.id, req.user.id, req.user.id, req.user.id, req.user.id);
    res.json(conversations);
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

router.get('/messages/:conversationId', authenticate, (req, res) => {
  try {
    const db = getDbSync();
    const conv = db.prepare('SELECT * FROM conversations WHERE id = ? AND (participant1_id = ? OR participant2_id = ?)').get(req.params.conversationId, req.user.id, req.user.id);
    if (!conv) return res.status(404).json({ error: 'Not found' });

    const messages = db.prepare('SELECT m.*, u.full_name as sender_name FROM messages m LEFT JOIN users u ON m.sender_id = u.id WHERE m.conversation_id = ? ORDER BY m.created_at ASC').all(req.params.conversationId);
    db.prepare('UPDATE messages SET is_read = 1 WHERE conversation_id = ? AND sender_id != ?').run(req.params.conversationId, req.user.id);
    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

router.post('/messages', authenticate, (req, res) => {
  try {
    const db = getDbSync();
    const { conversation_id, content, message_type } = req.body;
    if (!conversation_id || !content) return res.status(400).json({ error: 'conversation_id and content required' });

    const conv = db.prepare('SELECT * FROM conversations WHERE id = ? AND (participant1_id = ? OR participant2_id = ?)').get(conversation_id, req.user.id, req.user.id);
    if (!conv) return res.status(404).json({ error: 'Not found' });

    const mid = generateId();
    db.prepare('INSERT INTO messages (id, conversation_id, sender_id, content, message_type) VALUES (?, ?, ?, ?, ?)').run(mid, conversation_id, req.user.id, content, message_type || 'text');
    db.prepare("UPDATE conversations SET last_message = ?, last_message_at = datetime('now') WHERE id = ?").run(content.substring(0, 100), conversation_id);

    const otherId = conv.participant1_id === req.user.id ? conv.participant2_id : conv.participant1_id;
    db.prepare('INSERT INTO notifications (id, user_id, title, message, type, reference_id, reference_type) VALUES (?, ?, ?, ?, ?, ?, ?)').run(generateId(), otherId, 'New Message', `${req.user.full_name}: ${content.substring(0, 50)}`, 'chat', conversation_id, 'conversation');

    res.status(201).json({ id: mid, message: 'Sent' });
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

module.exports = router;
