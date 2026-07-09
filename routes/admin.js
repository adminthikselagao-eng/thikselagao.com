const express = require('express');
const { getDbSync } = require('../database');
const { generateId } = require('../utils/helpers');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/stats', authenticate, authorize('admin'), (req, res) => {
  try {
    const db = getDbSync();
    res.json({
      total_users: db.prepare('SELECT COUNT(*) as count FROM users').get().count,
      total_buyers: db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'buyer'").get().count,
      total_sellers: db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'seller'").get().count,
      total_requirements: db.prepare('SELECT COUNT(*) as count FROM requirements').get().count,
      open_requirements: db.prepare("SELECT COUNT(*) as count FROM requirements WHERE status = 'open'").get().count,
      total_quotations: db.prepare('SELECT COUNT(*) as count FROM quotations').get().count,
      total_orders: db.prepare('SELECT COUNT(*) as count FROM orders').get().count,
      total_gmv: db.prepare("SELECT COALESCE(SUM(total_amount), 0) as total FROM orders WHERE status != 'cancelled'").get().total,
      total_tenders: db.prepare('SELECT COUNT(*) as count FROM tenders').get().count,
      pending_kyc: db.prepare("SELECT COUNT(*) as count FROM users WHERE kyc_status = 'submitted'").get().count,
      active_auctions: db.prepare("SELECT COUNT(*) as count FROM reverse_auctions WHERE status = 'active'").get().count,
      open_disputes: db.prepare("SELECT COUNT(*) as count FROM disputes WHERE status = 'open'").get().count
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

router.get('/users', authenticate, authorize('admin'), (req, res) => {
  try {
    const db = getDbSync();
    const { role, kyc_status, search } = req.query;
    let where = 'WHERE 1=1';
    const params = [];
    if (role) { where += ' AND role = ?'; params.push(role); }
    if (kyc_status) { where += ' AND kyc_status = ?'; params.push(kyc_status); }
    if (search) { where += ' AND (full_name LIKE ? OR email LIKE ? OR company_name LIKE ?)'; params.push(`%${search}%`, `%${search}%`, `%${search}%`); }
    const users = db.prepare(`SELECT id, email, role, full_name, phone, company_name, is_verified, is_active, kyc_status, trust_score, created_at FROM users ${where} ORDER BY created_at DESC`).all(...params);
    res.json({ users, total: users.length });
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

router.put('/users/:id/kyc', authenticate, authorize('admin'), (req, res) => {
  try {
    const db = getDbSync();
    const { kyc_status } = req.body;
    db.prepare("UPDATE users SET kyc_status = ?, is_verified = CASE WHEN ? = 'verified' THEN 1 ELSE 0 END, updated_at = datetime('now') WHERE id = ?").run(kyc_status, kyc_status, req.params.id);
    db.prepare('INSERT INTO notifications (id, user_id, title, message, type, reference_id, reference_type) VALUES (?, ?, ?, ?, ?, ?, ?)').run(generateId(), req.params.id, 'KYC Update', `Your KYC has been ${kyc_status}`, 'system', req.params.id, 'user');
    res.json({ message: `KYC ${kyc_status}` });
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

router.put('/users/:id/toggle-active', authenticate, authorize('admin'), (req, res) => {
  try {
    const db = getDbSync();
    const user = db.prepare('SELECT is_active FROM users WHERE id = ?').get(req.params.id);
    if (!user) return res.status(404).json({ error: 'Not found' });
    const newStatus = user.is_active ? 0 : 1;
    db.prepare('UPDATE users SET is_active = ? WHERE id = ?').run(newStatus, req.params.id);
    res.json({ message: newStatus ? 'Activated' : 'Blocked' });
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

router.get('/orders', authenticate, authorize('admin'), (req, res) => {
  try {
    const db = getDbSync();
    res.json(db.prepare('SELECT o.*, r.title as requirement_title, buyer.full_name as buyer_name, seller.full_name as seller_name FROM orders o JOIN requirements r ON o.requirement_id = r.id LEFT JOIN users buyer ON o.buyer_id = buyer.id LEFT JOIN users seller ON o.seller_id = seller.id ORDER BY o.created_at DESC LIMIT 100').all());
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

router.get('/disputes', authenticate, authorize('admin'), (req, res) => {
  try {
    const db = getDbSync();
    res.json(db.prepare('SELECT d.*, o.order_number, u.full_name as raised_by_name FROM disputes d JOIN orders o ON d.order_id = o.id LEFT JOIN users u ON d.raised_by = u.id ORDER BY d.created_at DESC').all());
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

router.put('/disputes/:id', authenticate, authorize('admin'), (req, res) => {
  try {
    const db = getDbSync();
    const { resolution, status } = req.body;
    db.prepare("UPDATE disputes SET status = ?, resolution = ?, resolved_by = ?, resolved_at = datetime('now') WHERE id = ?").run(status || 'resolved', resolution, req.user.id, req.params.id);
    res.json({ message: 'Updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

router.get('/analytics', authenticate, authorize('admin'), (req, res) => {
  try {
    const db = getDbSync();
    const monthlyOrders = db.prepare("SELECT strftime('%Y-%m', created_at) as month, COUNT(*) as orders, SUM(total_amount) as revenue FROM orders WHERE status != 'cancelled' GROUP BY month ORDER BY month DESC LIMIT 12").all();
    const topCategories = db.prepare('SELECT c.name, COUNT(r.id) as count FROM requirements r JOIN categories c ON r.category_id = c.id GROUP BY c.id ORDER BY count DESC LIMIT 10').all();
    const topSellers = db.prepare('SELECT u.full_name, u.company_name, sp.rating, sp.total_orders FROM seller_profiles sp JOIN users u ON sp.user_id = u.id ORDER BY sp.total_orders DESC LIMIT 10').all();
    res.json({ monthlyOrders, topCategories, topSellers });
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

module.exports = router;
