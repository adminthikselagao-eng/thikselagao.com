const express = require('express');
const { getDbSync } = require('../database');
const { generateId } = require('../utils/helpers');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.post('/', authenticate, authorize('buyer', 'admin'), (req, res) => {
  try {
    const db = getDbSync();
    const { requirement_id, start_time, end_time, starting_price, min_decrement, auto_extend, extend_minutes } = req.body;
    if (!requirement_id || !start_time || !end_time || !starting_price) return res.status(400).json({ error: 'Missing fields' });

    const requirement = db.prepare('SELECT * FROM requirements WHERE id = ? AND buyer_id = ?').get(requirement_id, req.user.id);
    if (!requirement) return res.status(404).json({ error: 'Not found' });

    const id = generateId();
    db.prepare('INSERT INTO reverse_auctions (id, requirement_id, start_time, end_time, starting_price, current_lowest, min_decrement, auto_extend, extend_minutes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, requirement_id, start_time, end_time, starting_price, starting_price, min_decrement || 1, auto_extend !== undefined ? auto_extend : 1, extend_minutes || 5);
    res.status(201).json({ id, message: 'Auction created' });
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

router.get('/', (req, res) => {
  try {
    const db = getDbSync();
    const auctions = db.prepare("SELECT ra.*, r.title, r.description, r.delivery_city, u.company_name as buyer_company, c.name as category_name FROM reverse_auctions ra JOIN requirements r ON ra.requirement_id = r.id LEFT JOIN users u ON r.buyer_id = u.id LEFT JOIN categories c ON r.category_id = c.id WHERE ra.status IN ('scheduled', 'active') ORDER BY ra.start_time ASC").all();
    res.json(auctions);
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

router.get('/:id', (req, res) => {
  try {
    const db = getDbSync();
    const auction = db.prepare('SELECT ra.*, r.title, r.description, r.specifications, r.quantity, r.unit, r.delivery_location, u.full_name as buyer_name, u.company_name as buyer_company FROM reverse_auctions ra JOIN requirements r ON ra.requirement_id = r.id LEFT JOIN users u ON r.buyer_id = u.id WHERE ra.id = ?').get(req.params.id);
    if (!auction) return res.status(404).json({ error: 'Not found' });
    const bids = db.prepare('SELECT ab.*, u.company_name as seller_company FROM auction_bids ab LEFT JOIN users u ON ab.seller_id = u.id WHERE ab.auction_id = ? ORDER BY ab.bid_amount ASC').all(req.params.id);
    res.json({ ...auction, bids });
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

router.post('/:id/bid', authenticate, authorize('seller', 'admin'), (req, res) => {
  try {
    const db = getDbSync();
    const { bid_amount } = req.body;
    const auction = db.prepare('SELECT * FROM reverse_auctions WHERE id = ?').get(req.params.id);
    if (!auction) return res.status(404).json({ error: 'Not found' });
    if (auction.status !== 'active') return res.status(400).json({ error: 'Auction not active' });
    if (bid_amount >= auction.current_lowest) return res.status(400).json({ error: `Must be lower than ${auction.current_lowest}` });
    if (auction.current_lowest - bid_amount < auction.min_decrement) return res.status(400).json({ error: `Min decrement: ${auction.min_decrement}` });

    const id = generateId();
    db.prepare('INSERT INTO auction_bids (id, auction_id, seller_id, bid_amount) VALUES (?, ?, ?, ?)').run(id, req.params.id, req.user.id, bid_amount);
    db.prepare('UPDATE reverse_auctions SET current_lowest = ? WHERE id = ?').run(bid_amount, req.params.id);

    res.status(201).json({ id, message: 'Bid placed', current_lowest: bid_amount });
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

module.exports = router;
