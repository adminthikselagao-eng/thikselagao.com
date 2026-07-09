const express = require('express');
const { getDbSync } = require('../database');
const { generateId, generateOrderNumber } = require('../utils/helpers');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/my', authenticate, (req, res) => {
  try {
    const db = getDbSync();
    let query;
    if (req.user.role === 'seller') {
      query = 'SELECT o.*, r.title as requirement_title, u.full_name as buyer_name, u.company_name as buyer_company FROM orders o JOIN requirements r ON o.requirement_id = r.id LEFT JOIN users u ON o.buyer_id = u.id WHERE o.seller_id = ? ORDER BY o.created_at DESC';
    } else {
      query = 'SELECT o.*, r.title as requirement_title, u.full_name as seller_name, u.company_name as seller_company FROM orders o JOIN requirements r ON o.requirement_id = r.id LEFT JOIN users u ON o.seller_id = u.id WHERE o.buyer_id = ? ORDER BY o.created_at DESC';
    }
    res.json(db.prepare(query).all(req.user.id));
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

router.get('/:id', authenticate, (req, res) => {
  try {
    const db = getDbSync();
    const order = db.prepare("SELECT o.*, r.title as requirement_title, buyer.full_name as buyer_name, buyer.company_name as buyer_company, buyer.phone as buyer_phone, seller.full_name as seller_name, seller.company_name as seller_company, seller.phone as seller_phone FROM orders o JOIN requirements r ON o.requirement_id = r.id LEFT JOIN users buyer ON o.buyer_id = buyer.id LEFT JOIN users seller ON o.seller_id = seller.id WHERE o.id = ? AND (o.buyer_id = ? OR o.seller_id = ? OR ? = 'admin')").get(req.params.id, req.user.id, req.user.id, req.user.role);
    if (!order) return res.status(404).json({ error: 'Not found' });

    const payments = db.prepare('SELECT * FROM payments WHERE order_id = ? ORDER BY created_at DESC').all(req.params.id);
    const contract = db.prepare('SELECT * FROM contracts WHERE order_id = ?').get(req.params.id);
    res.json({ ...order, payments, contract });
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

router.put('/:id/status', authenticate, (req, res) => {
  try {
    const db = getDbSync();
    const { status } = req.body;
    const order = db.prepare('SELECT * FROM orders WHERE id = ? AND (buyer_id = ? OR seller_id = ?)').get(req.params.id, req.user.id, req.user.id);
    if (!order) return res.status(404).json({ error: 'Not found' });

    db.prepare("UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, req.params.id);
    const notifyUser = req.user.id === order.buyer_id ? order.seller_id : order.buyer_id;
    db.prepare('INSERT INTO notifications (id, user_id, title, message, type, reference_id, reference_type) VALUES (?, ?, ?, ?, ?, ?, ?)').run(generateId(), notifyUser, 'Order Updated', `Order ${order.order_number} status: ${status}`, 'order', req.params.id, 'order');
    res.json({ message: 'Status updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

router.post('/:id/pay', authenticate, (req, res) => {
  try {
    const db = getDbSync();
    const { amount, payment_type, payment_method } = req.body;
    const order = db.prepare('SELECT * FROM orders WHERE id = ? AND buyer_id = ?').get(req.params.id, req.user.id);
    if (!order) return res.status(404).json({ error: 'Not found' });

    const paymentId = generateId();
    db.prepare("INSERT INTO payments (id, order_id, payer_id, payee_id, amount, payment_type, payment_method, status, escrow_status) VALUES (?, ?, ?, ?, ?, ?, ?, 'completed', 'held')").run(paymentId, req.params.id, req.user.id, order.seller_id, amount, payment_type || 'full', payment_method || 'wallet');

    const totalPaid = db.prepare("SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE order_id = ? AND status = 'completed'").get(req.params.id).total;
    const newStatus = totalPaid >= order.total_amount ? 'paid' : 'partial';
    db.prepare("UPDATE orders SET payment_status = ?, updated_at = datetime('now') WHERE id = ?").run(newStatus, req.params.id);

    res.json({ message: 'Payment recorded', payment_id: paymentId });
  } catch (err) {
    res.status(500).json({ error: 'Payment failed' });
  }
});

router.post('/:id/release-escrow', authenticate, (req, res) => {
  try {
    const db = getDbSync();
    const order = db.prepare('SELECT * FROM orders WHERE id = ? AND buyer_id = ?').get(req.params.id, req.user.id);
    if (!order) return res.status(404).json({ error: 'Not found' });

    db.prepare("UPDATE payments SET escrow_status = 'released' WHERE order_id = ? AND escrow_status = 'held'").run(req.params.id);
    const totalRelease = db.prepare("SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE order_id = ? AND status = 'completed'").get(req.params.id).total;
    db.prepare("UPDATE wallets SET balance = balance + ?, updated_at = datetime('now') WHERE user_id = ?").run(totalRelease, order.seller_id);
    db.prepare("INSERT INTO wallet_transactions (id, wallet_id, amount, type, description, reference_id) VALUES (?, (SELECT id FROM wallets WHERE user_id = ?), ?, 'credit', ?, ?)").run(generateId(), order.seller_id, totalRelease, `Payment for order ${order.order_number}`, req.params.id);

    res.json({ message: 'Escrow released' });
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

module.exports = router;
