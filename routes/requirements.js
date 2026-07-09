const express = require('express');
const { getDbSync } = require('../database');
const { generateId, formatResponse } = require('../utils/helpers');
const { authenticate, authorize, optionalAuth } = require('../middleware/auth');

const router = express.Router();

router.post('/', authenticate, authorize('buyer', 'admin'), (req, res) => {
  try {
    const db = getDbSync();
    const { title, description, requirement_type, category_id, subcategory_id, quantity, unit, budget_min, budget_max, delivery_location, delivery_city, delivery_state, delivery_pincode, deadline, delivery_timeline, specifications, urgency, visibility, items, invited_sellers, images, documents } = req.body;

    if (!title || !requirement_type) return res.status(400).json({ error: 'Title and requirement_type are required' });

    const id = generateId();
    db.prepare('INSERT INTO requirements (id, buyer_id, title, description, requirement_type, category_id, subcategory_id, quantity, unit, budget_min, budget_max, delivery_location, delivery_city, delivery_state, delivery_pincode, deadline, delivery_timeline, specifications, urgency, visibility, images, documents) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, req.user.id, title, description || null, requirement_type, category_id || null, subcategory_id || null, quantity || null, unit || null, budget_min || null, budget_max || null, delivery_location || null, delivery_city || null, delivery_state || null, delivery_pincode || null, deadline || null, delivery_timeline || null, specifications || null, urgency || 'normal', visibility || 'public', images || null, documents || null);

    if (items && Array.isArray(items) && items.length > 0) {
      items.forEach((item, idx) => {
        db.prepare('INSERT INTO requirement_items (id, requirement_id, item_name, description, quantity, unit, specifications, images, documents, budget_min, budget_max, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(generateId(), id, item.item_name, item.description || null, item.quantity || 1, item.unit || null, item.specifications || null, item.images || null, item.documents || null, item.budget_min || null, item.budget_max || null, idx);
      });
    }

    if (invited_sellers && Array.isArray(invited_sellers)) {
      invited_sellers.forEach(sellerId => {
        db.prepare('INSERT INTO requirement_invitations (id, requirement_id, seller_id) VALUES (?, ?, ?)').run(generateId(), id, sellerId);
      });
    }

    // Notify matching sellers
    if (category_id) {
      const matchingSellers = db.prepare('SELECT seller_id FROM seller_categories WHERE category_id = ?').all(category_id);
      matchingSellers.forEach(s => {
        if (s.seller_id !== req.user.id) {
          db.prepare('INSERT INTO notifications (id, user_id, title, message, type, reference_id, reference_type) VALUES (?, ?, ?, ?, ?, ?, ?)').run(generateId(), s.seller_id, 'New Requirement', `New requirement: ${title}`, 'requirement', id, 'requirement');
        }
      });
    }

    res.status(201).json({ id, message: 'Requirement posted successfully' });
  } catch (err) {
    console.error('Create requirement error:', err);
    res.status(500).json({ error: 'Failed to create requirement' });
  }
});

router.get('/', optionalAuth, (req, res) => {
  try {
    const db = getDbSync();
    const { page = 1, limit = 20, category_id, status, requirement_type, search, city, state, urgency, sort } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let where = "WHERE r.visibility = 'public'";
    const params = [];

    if (status) { where += ' AND r.status = ?'; params.push(status); }
    else { where += " AND r.status = 'open'"; }
    if (category_id) { where += ' AND (r.category_id = ? OR r.subcategory_id = ?)'; params.push(category_id, category_id); }
    if (requirement_type) { where += ' AND r.requirement_type = ?'; params.push(requirement_type); }
    if (city) { where += ' AND r.delivery_city LIKE ?'; params.push(`%${city}%`); }
    if (state) { where += ' AND r.delivery_state LIKE ?'; params.push(`%${state}%`); }
    if (urgency) { where += ' AND r.urgency = ?'; params.push(urgency); }
    if (search) { where += ' AND (r.title LIKE ? OR r.description LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }

    let orderBy = 'ORDER BY r.created_at DESC';
    if (sort === 'budget_high') orderBy = 'ORDER BY r.budget_max DESC';
    if (sort === 'budget_low') orderBy = 'ORDER BY r.budget_min ASC';
    if (sort === 'deadline') orderBy = 'ORDER BY r.deadline ASC';

    const total = db.prepare(`SELECT COUNT(*) as count FROM requirements r ${where}`).get(...params).count;
    const requirements = db.prepare(`SELECT r.*, u.full_name as buyer_name, u.company_name as buyer_company, c.name as category_name FROM requirements r LEFT JOIN users u ON r.buyer_id = u.id LEFT JOIN categories c ON r.category_id = c.id ${where} ${orderBy} LIMIT ? OFFSET ?`).all(...params, parseInt(limit), offset);

    res.json(formatResponse(requirements, parseInt(page), parseInt(limit), total));
  } catch (err) {
    console.error('List requirements error:', err);
    res.status(500).json({ error: 'Failed to fetch requirements' });
  }
});

router.get('/my', authenticate, (req, res) => {
  try {
    const db = getDbSync();
    const { status } = req.query;
    let query = 'SELECT r.*, c.name as category_name FROM requirements r LEFT JOIN categories c ON r.category_id = c.id WHERE r.buyer_id = ?';
    const params = [req.user.id];
    if (status) { query += ' AND r.status = ?'; params.push(status); }
    query += ' ORDER BY r.created_at DESC';
    res.json(db.prepare(query).all(...params));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch requirements' });
  }
});

router.get('/:id', optionalAuth, (req, res) => {
  try {
    const db = getDbSync();
    const requirement = db.prepare('SELECT r.*, u.full_name as buyer_name, u.company_name as buyer_company, u.city as buyer_city, c.name as category_name FROM requirements r LEFT JOIN users u ON r.buyer_id = u.id LEFT JOIN categories c ON r.category_id = c.id WHERE r.id = ?').get(req.params.id);
    if (!requirement) return res.status(404).json({ error: 'Requirement not found' });

    const items = db.prepare('SELECT * FROM requirement_items WHERE requirement_id = ? ORDER BY sort_order').all(req.params.id);
    const quotationCount = db.prepare('SELECT COUNT(*) as count FROM quotations WHERE requirement_id = ?').get(req.params.id).count;

    let quotations = [];
    if (req.user && req.user.id === requirement.buyer_id) {
      quotations = db.prepare('SELECT q.*, u.full_name as seller_name, u.company_name as seller_company, sp.rating as seller_rating FROM quotations q LEFT JOIN users u ON q.seller_id = u.id LEFT JOIN seller_profiles sp ON q.seller_id = sp.user_id WHERE q.requirement_id = ? ORDER BY q.total_amount ASC').all(req.params.id);
    }

    let my_quotation = null;
    if (req.user && req.user.role === 'seller') {
      my_quotation = db.prepare("SELECT * FROM quotations WHERE requirement_id = ? AND seller_id = ? ORDER BY created_at DESC LIMIT 1").get(req.params.id, req.user.id);
    }

    res.json({ ...requirement, items, quotation_count: quotationCount, quotations, my_quotation });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch requirement' });
  }
});

router.put('/:id', authenticate, (req, res) => {
  try {
    const db = getDbSync();
    const requirement = db.prepare('SELECT * FROM requirements WHERE id = ? AND buyer_id = ?').get(req.params.id, req.user.id);
    if (!requirement) return res.status(404).json({ error: 'Requirement not found' });

    const { title, description, quantity, budget_min, budget_max, deadline, delivery_timeline, specifications, urgency, status } = req.body;
    db.prepare('UPDATE requirements SET title = COALESCE(?, title), description = COALESCE(?, description), quantity = COALESCE(?, quantity), budget_min = COALESCE(?, budget_min), budget_max = COALESCE(?, budget_max), deadline = COALESCE(?, deadline), delivery_timeline = COALESCE(?, delivery_timeline), specifications = COALESCE(?, specifications), urgency = COALESCE(?, urgency), status = COALESCE(?, status), updated_at = datetime(\'now\') WHERE id = ?').run(title, description, quantity, budget_min, budget_max, deadline, delivery_timeline, specifications, urgency, status, req.params.id);

    res.json({ message: 'Requirement updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update requirement' });
  }
});

router.post('/:id/award', authenticate, (req, res) => {
  try {
    const db = getDbSync();
    const { quotation_id } = req.body;
    const requirement = db.prepare('SELECT * FROM requirements WHERE id = ? AND buyer_id = ?').get(req.params.id, req.user.id);
    if (!requirement) return res.status(404).json({ error: 'Requirement not found' });

    const quotation = db.prepare('SELECT * FROM quotations WHERE id = ? AND requirement_id = ?').get(quotation_id, req.params.id);
    if (!quotation) return res.status(404).json({ error: 'Quotation not found' });

    db.prepare("UPDATE requirements SET status = 'awarded', awarded_to = ?, updated_at = datetime('now') WHERE id = ?").run(quotation.seller_id, req.params.id);
    db.prepare("UPDATE quotations SET status = 'accepted', updated_at = datetime('now') WHERE id = ?").run(quotation_id);
    db.prepare("UPDATE quotations SET status = 'rejected', updated_at = datetime('now') WHERE requirement_id = ? AND id != ? AND status = 'submitted'").run(req.params.id, quotation_id);

    const { generateOrderNumber } = require('../utils/helpers');
    const orderId = generateId();
    db.prepare('INSERT INTO orders (id, order_number, requirement_id, quotation_id, buyer_id, seller_id, total_amount, tax_amount, delivery_address, expected_delivery) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(orderId, generateOrderNumber(), req.params.id, quotation_id, req.user.id, quotation.seller_id, quotation.total_amount, quotation.tax_amount, requirement.delivery_location, quotation.delivery_timeline);

    db.prepare('INSERT INTO notifications (id, user_id, title, message, type, reference_id, reference_type) VALUES (?, ?, ?, ?, ?, ?, ?)').run(generateId(), quotation.seller_id, 'Order Awarded!', `Your quotation for "${requirement.title}" has been accepted!`, 'order', orderId, 'order');

    res.json({ message: 'Requirement awarded', order_id: orderId });
  } catch (err) {
    console.error('Award error:', err);
    res.status(500).json({ error: 'Failed to award requirement' });
  }
});

module.exports = router;
