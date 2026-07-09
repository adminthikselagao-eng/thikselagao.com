const express = require('express');
const { getDbSync } = require('../database');
const { generateId } = require('../utils/helpers');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.post('/', authenticate, authorize('seller', 'admin'), (req, res) => {
  try {
    const db = getDbSync();
    const { requirement_id, total_amount, tax_amount, delivery_timeline, warranty_period, payment_terms, validity_period, notes, items, images, technical_document } = req.body;
    if (!requirement_id || !total_amount) return res.status(400).json({ error: 'requirement_id and total_amount required' });

    const requirement = db.prepare('SELECT * FROM requirements WHERE id = ?').get(requirement_id);
    if (!requirement) return res.status(404).json({ error: 'Requirement not found' });
    if (requirement.status !== 'open') return res.status(400).json({ error: 'Requirement not open' });

    const existing = db.prepare("SELECT id FROM quotations WHERE requirement_id = ? AND seller_id = ? AND status NOT IN ('withdrawn', 'rejected')").get(requirement_id, req.user.id);
    if (existing) return res.status(409).json({ error: 'Already submitted. Use revise instead.' });

    const id = generateId();
    db.prepare('INSERT INTO quotations (id, requirement_id, seller_id, total_amount, tax_amount, delivery_timeline, warranty_period, payment_terms, validity_period, notes, images, technical_document) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, requirement_id, req.user.id, total_amount, tax_amount || 0, delivery_timeline || null, warranty_period || null, payment_terms || null, validity_period || null, notes || null, images || null, technical_document || null);

    if (items && Array.isArray(items)) {
      items.forEach((item, idx) => {
        db.prepare('INSERT INTO quotation_items (id, quotation_id, requirement_item_id, item_name, quantity, unit_price, tax_rate, total_price, specifications, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(generateId(), id, item.requirement_item_id || null, item.item_name, item.quantity || 1, item.unit_price, item.tax_rate || 0, item.total_price, item.specifications || null, idx);
      });
    }

    db.prepare('UPDATE requirements SET total_quotations = total_quotations + 1 WHERE id = ?').run(requirement_id);
    db.prepare('INSERT INTO notifications (id, user_id, title, message, type, reference_id, reference_type) VALUES (?, ?, ?, ?, ?, ?, ?)').run(generateId(), requirement.buyer_id, 'New Quotation', `New quotation of Rs.${total_amount} for "${requirement.title}"`, 'quotation', id, 'quotation');

    res.status(201).json({ id, message: 'Quotation submitted' });
  } catch (err) {
    console.error('Submit quotation error:', err);
    res.status(500).json({ error: 'Failed to submit quotation' });
  }
});

router.get('/my', authenticate, authorize('seller', 'admin'), (req, res) => {
  try {
    const db = getDbSync();
    const { status } = req.query;
    let query = 'SELECT q.*, r.title as requirement_title, r.requirement_type, r.status as requirement_status, u.full_name as buyer_name, u.company_name as buyer_company FROM quotations q LEFT JOIN requirements r ON q.requirement_id = r.id LEFT JOIN users u ON r.buyer_id = u.id WHERE q.seller_id = ?';
    const params = [req.user.id];
    if (status) { query += ' AND q.status = ?'; params.push(status); }
    query += ' ORDER BY q.created_at DESC';
    res.json(db.prepare(query).all(...params));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch quotations' });
  }
});

router.get('/:id', authenticate, (req, res) => {
  try {
    const db = getDbSync();
    const quotation = db.prepare('SELECT q.*, r.title as requirement_title, u.full_name as seller_name, u.company_name as seller_company, sp.rating as seller_rating FROM quotations q LEFT JOIN requirements r ON q.requirement_id = r.id LEFT JOIN users u ON q.seller_id = u.id LEFT JOIN seller_profiles sp ON q.seller_id = sp.user_id WHERE q.id = ?').get(req.params.id);
    if (!quotation) return res.status(404).json({ error: 'Not found' });
    const items = db.prepare('SELECT * FROM quotation_items WHERE quotation_id = ? ORDER BY sort_order').all(req.params.id);
    res.json({ ...quotation, items });
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

router.post('/:id/revise', authenticate, authorize('seller', 'admin'), (req, res) => {
  try {
    const db = getDbSync();
    const original = db.prepare('SELECT * FROM quotations WHERE id = ? AND seller_id = ?').get(req.params.id, req.user.id);
    if (!original) return res.status(404).json({ error: 'Not found' });

    const { total_amount, tax_amount, delivery_timeline, warranty_period, payment_terms, notes, items } = req.body;
    db.prepare("UPDATE quotations SET status = 'withdrawn' WHERE id = ?").run(req.params.id);

    const id = generateId();
    db.prepare('INSERT INTO quotations (id, requirement_id, seller_id, total_amount, tax_amount, delivery_timeline, warranty_period, payment_terms, validity_period, notes, is_revised, revision_of) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)').run(id, original.requirement_id, req.user.id, total_amount || original.total_amount, tax_amount || original.tax_amount, delivery_timeline || original.delivery_timeline, warranty_period || original.warranty_period, payment_terms || original.payment_terms, original.validity_period, notes || original.notes, req.params.id);

    if (items && Array.isArray(items)) {
      items.forEach((item, idx) => {
        db.prepare('INSERT INTO quotation_items (id, quotation_id, requirement_item_id, item_name, quantity, unit_price, tax_rate, total_price, specifications, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(generateId(), id, item.requirement_item_id || null, item.item_name, item.quantity || 1, item.unit_price, item.tax_rate || 0, item.total_price, item.specifications || null, idx);
      });
    }

    res.json({ id, message: 'Quotation revised' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to revise' });
  }
});

router.post('/:id/withdraw', authenticate, authorize('seller', 'admin'), (req, res) => {
  try {
    const db = getDbSync();
    const quotation = db.prepare('SELECT * FROM quotations WHERE id = ? AND seller_id = ?').get(req.params.id, req.user.id);
    if (!quotation) return res.status(404).json({ error: 'Not found' });
    if (['withdrawn', 'accepted', 'rejected'].includes(quotation.status)) return res.status(400).json({ error: `Cannot withdraw a ${quotation.status} quotation` });
    db.prepare("UPDATE quotations SET status = 'withdrawn', updated_at = datetime('now') WHERE id = ?").run(req.params.id);
    db.prepare('UPDATE requirements SET total_quotations = MAX(total_quotations - 1, 0) WHERE id = ?').run(quotation.requirement_id);
    res.json({ message: 'Quotation withdrawn' });
  } catch (err) {
    console.error('Withdraw quotation error:', err);
    res.status(500).json({ error: 'Failed to withdraw quotation' });
  }
});

router.put('/:id', authenticate, authorize('seller', 'admin'), (req, res) => {
  try {
    const db = getDbSync();
    const quotation = db.prepare('SELECT * FROM quotations WHERE id = ? AND seller_id = ?').get(req.params.id, req.user.id);
    if (!quotation) return res.status(404).json({ error: 'Not found' });
    if (['withdrawn', 'accepted', 'rejected'].includes(quotation.status)) return res.status(400).json({ error: `Cannot edit a ${quotation.status} quotation` });
    const { total_amount, tax_amount, delivery_timeline, warranty_period, payment_terms, notes, images, technical_document } = req.body;
    db.prepare("UPDATE quotations SET total_amount = ?, tax_amount = ?, delivery_timeline = ?, warranty_period = ?, payment_terms = ?, notes = ?, images = ?, technical_document = ?, updated_at = datetime('now') WHERE id = ?").run(
      total_amount || quotation.total_amount, tax_amount ?? quotation.tax_amount, delivery_timeline ?? quotation.delivery_timeline, warranty_period ?? quotation.warranty_period, payment_terms ?? quotation.payment_terms, notes ?? quotation.notes, images ?? quotation.images, technical_document ?? quotation.technical_document, req.params.id
    );
    res.json({ message: 'Quotation updated' });
  } catch (err) {
    console.error('Update quotation error:', err);
    res.status(500).json({ error: 'Failed to update quotation' });
  }
});

router.post('/:id/shortlist', authenticate, authorize('buyer', 'admin'), (req, res) => {
  try {
    const db = getDbSync();
    const quotation = db.prepare('SELECT q.*, r.buyer_id FROM quotations q JOIN requirements r ON q.requirement_id = r.id WHERE q.id = ?').get(req.params.id);
    if (!quotation || quotation.buyer_id !== req.user.id) return res.status(404).json({ error: 'Not found' });
    db.prepare("UPDATE quotations SET status = 'shortlisted', updated_at = datetime('now') WHERE id = ?").run(req.params.id);
    db.prepare('INSERT INTO notifications (id, user_id, title, message, type, reference_id, reference_type) VALUES (?, ?, ?, ?, ?, ?, ?)').run(generateId(), quotation.seller_id, 'Quotation Shortlisted', 'Your quotation has been shortlisted!', 'quotation', req.params.id, 'quotation');
    res.json({ message: 'Shortlisted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

module.exports = router;
