const express = require('express');
const { getDbSync } = require('../database');
const { generateId, generateTenderNumber } = require('../utils/helpers');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.post('/', authenticate, authorize('buyer', 'admin'), (req, res) => {
  try {
    const db = getDbSync();
    const { requirement_id, tender_type, bid_type, emd_amount, emd_deadline, technical_bid_required, pre_qualification, evaluation_criteria, terms_conditions, opening_date, closing_date, bid_opening_date } = req.body;
    if (!requirement_id) return res.status(400).json({ error: 'requirement_id required' });

    const requirement = db.prepare('SELECT * FROM requirements WHERE id = ? AND buyer_id = ?').get(requirement_id, req.user.id);
    if (!requirement) return res.status(404).json({ error: 'Requirement not found' });

    const id = generateId();
    const tenderNumber = generateTenderNumber();
    db.prepare('INSERT INTO tenders (id, requirement_id, tender_number, tender_type, bid_type, emd_amount, emd_deadline, technical_bid_required, pre_qualification, evaluation_criteria, terms_conditions, opening_date, closing_date, bid_opening_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, requirement_id, tenderNumber, tender_type || 'open', bid_type || 'fixed', emd_amount || 0, emd_deadline || null, technical_bid_required || 0, pre_qualification || null, evaluation_criteria || null, terms_conditions || null, opening_date || null, closing_date || null, bid_opening_date || null);

    db.prepare("UPDATE requirements SET requirement_type = 'tender' WHERE id = ?").run(requirement_id);
    res.status(201).json({ id, tender_number: tenderNumber, message: 'Tender created' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create tender' });
  }
});

router.get('/', (req, res) => {
  try {
    const db = getDbSync();
    const { status, bid_type, search } = req.query;
    let where = "WHERE t.status != 'draft'";
    const params = [];
    if (status) { where += ' AND t.status = ?'; params.push(status); }
    if (bid_type) { where += ' AND t.bid_type = ?'; params.push(bid_type); }
    if (search) { where += ' AND (r.title LIKE ? OR t.tender_number LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }

    const tenders = db.prepare(`SELECT t.*, r.title, r.description, r.budget_min, r.budget_max, r.delivery_city, r.delivery_state, u.full_name as buyer_name, u.company_name as buyer_company, c.name as category_name FROM tenders t JOIN requirements r ON t.requirement_id = r.id LEFT JOIN users u ON r.buyer_id = u.id LEFT JOIN categories c ON r.category_id = c.id ${where} ORDER BY t.created_at DESC`).all(...params);
    res.json(tenders);
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

router.get('/:id', (req, res) => {
  try {
    const db = getDbSync();
    const tender = db.prepare('SELECT t.*, r.title, r.description, r.budget_min, r.budget_max, r.quantity, r.unit, r.delivery_location, r.delivery_city, r.delivery_state, r.specifications, r.buyer_id, u.full_name as buyer_name, u.company_name as buyer_company FROM tenders t JOIN requirements r ON t.requirement_id = r.id LEFT JOIN users u ON r.buyer_id = u.id WHERE t.id = ?').get(req.params.id);
    if (!tender) return res.status(404).json({ error: 'Not found' });
    const items = db.prepare('SELECT * FROM requirement_items WHERE requirement_id = ?').all(tender.requirement_id);
    res.json({ ...tender, items });
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

module.exports = router;
