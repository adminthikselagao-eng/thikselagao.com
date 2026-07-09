const express = require('express');
const { getDbSync } = require('../database');
const { optionalAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', optionalAuth, (req, res) => {
  try {
    const db = getDbSync();
    const { q, type } = req.query;
    if (!q) return res.status(400).json({ error: 'Query required' });
    const s = `%${q}%`;
    const results = {};

    if (!type || type === 'requirements') {
      results.requirements = db.prepare("SELECT r.id, r.title, r.requirement_type, r.budget_max, r.delivery_city, r.status, r.created_at, c.name as category_name FROM requirements r LEFT JOIN categories c ON r.category_id = c.id WHERE r.visibility = 'public' AND r.status = 'open' AND (r.title LIKE ? OR r.description LIKE ?) ORDER BY r.created_at DESC LIMIT 20").all(s, s);
    }
    if (!type || type === 'tenders') {
      results.tenders = db.prepare("SELECT t.id, t.tender_number, t.bid_type, t.closing_date, t.status, r.title, r.budget_max FROM tenders t JOIN requirements r ON t.requirement_id = r.id WHERE t.status = 'published' AND (r.title LIKE ? OR t.tender_number LIKE ?) ORDER BY t.created_at DESC LIMIT 20").all(s, s);
    }
    if (!type || type === 'vendors') {
      results.vendors = db.prepare("SELECT u.id, u.full_name, u.company_name, u.city, u.state, u.is_verified, sp.rating, sp.total_orders, sp.keywords FROM users u LEFT JOIN seller_profiles sp ON u.id = sp.user_id WHERE u.role = 'seller' AND u.is_active = 1 AND (u.full_name LIKE ? OR u.company_name LIKE ? OR sp.keywords LIKE ?) ORDER BY sp.rating DESC LIMIT 20").all(s, s, s);
    }
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: 'Search failed' });
  }
});

router.get('/vendors', (req, res) => {
  try {
    const db = getDbSync();
    const { category_id, city, state, search } = req.query;
    let where = "WHERE u.role = 'seller' AND u.is_active = 1";
    const params = [];
    if (category_id) { where += ' AND sc.category_id = ?'; params.push(category_id); }
    if (city) { where += ' AND u.city LIKE ?'; params.push(`%${city}%`); }
    if (state) { where += ' AND u.state LIKE ?'; params.push(`%${state}%`); }
    if (search) { where += ' AND (u.company_name LIKE ? OR sp.keywords LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }

    const vendors = db.prepare(`SELECT DISTINCT u.id, u.full_name, u.company_name, u.city, u.state, u.is_verified, sp.rating, sp.total_orders, sp.total_reviews, sp.business_description, sp.keywords, sp.service_areas FROM users u LEFT JOIN seller_profiles sp ON u.id = sp.user_id LEFT JOIN seller_categories sc ON u.id = sc.seller_id ${where} ORDER BY sp.rating DESC LIMIT 50`).all(...params);
    res.json(vendors);
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

module.exports = router;
