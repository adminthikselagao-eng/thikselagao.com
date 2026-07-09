const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getDbSync } = require('../database');
const { generateId } = require('../utils/helpers');
const { authenticate } = require('../middleware/auth');
require('dotenv').config();

const router = express.Router();

router.post('/register', (req, res) => {
  try {
    const db = getDbSync();
    const { email, password, role, full_name, phone, company_name, company_type, gst_number, pan_number, address, city, state, pincode } = req.body;

    if (!email || !password || !role || !full_name) {
      return res.status(400).json({ error: 'Email, password, role, and full_name are required' });
    }
    if (!['buyer', 'seller'].includes(role)) {
      return res.status(400).json({ error: 'Role must be buyer or seller' });
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) return res.status(409).json({ error: 'Email already registered' });

    const hashedPassword = bcrypt.hashSync(password, 10);
    const userId = generateId();

    db.prepare('INSERT INTO users (id, email, password, role, full_name, phone, company_name, company_type, gst_number, pan_number, address, city, state, pincode) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(userId, email, hashedPassword, role, full_name, phone || null, company_name || null, company_type || null, gst_number || null, pan_number || null, address || null, city || null, state || null, pincode || null);

    db.prepare('INSERT INTO wallets (id, user_id) VALUES (?, ?)').run(generateId(), userId);

    if (role === 'seller') {
      db.prepare('INSERT INTO seller_profiles (id, user_id) VALUES (?, ?)').run(generateId(), userId);
    }

    const token = jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN });

    res.status(201).json({ message: 'Registration successful', token, user: { id: userId, email, role, full_name, company_name } });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

router.post('/login', (req, res) => {
  try {
    const db = getDbSync();
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    if (!user.is_active) return res.status(403).json({ error: 'Account is deactivated' });

    const validPassword = bcrypt.compareSync(password, user.password);
    if (!validPassword) return res.status(401).json({ error: 'Invalid credentials' });

    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN });

    res.json({
      token,
      user: { id: user.id, email: user.email, role: user.role, full_name: user.full_name, company_name: user.company_name, kyc_status: user.kyc_status, is_verified: user.is_verified }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

router.get('/me', authenticate, (req, res) => {
  try {
    const db = getDbSync();
    const user = db.prepare('SELECT id, email, role, full_name, phone, company_name, company_type, gst_number, pan_number, address, city, state, pincode, profile_image, is_verified, kyc_status, trust_score, created_at FROM users WHERE id = ?').get(req.user.id);

    let sellerProfile = null;
    if (user.role === 'seller') {
      sellerProfile = db.prepare('SELECT * FROM seller_profiles WHERE user_id = ?').get(user.id);
    }
    const wallet = db.prepare('SELECT balance FROM wallets WHERE user_id = ?').get(user.id);

    res.json({ user, sellerProfile, wallet });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

router.put('/profile', authenticate, (req, res) => {
  try {
    const db = getDbSync();
    const { full_name, phone, company_name, company_type, gst_number, pan_number, address, city, state, pincode } = req.body;

    db.prepare(`UPDATE users SET full_name = COALESCE(?, full_name), phone = COALESCE(?, phone), company_name = COALESCE(?, company_name), company_type = COALESCE(?, company_type), gst_number = COALESCE(?, gst_number), pan_number = COALESCE(?, pan_number), address = COALESCE(?, address), city = COALESCE(?, city), state = COALESCE(?, state), pincode = COALESCE(?, pincode), updated_at = datetime('now') WHERE id = ?`).run(full_name, phone, company_name, company_type, gst_number, pan_number, address, city, state, pincode, req.user.id);

    res.json({ message: 'Profile updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

router.put('/seller-profile', authenticate, (req, res) => {
  try {
    if (req.user.role !== 'seller') return res.status(403).json({ error: 'Sellers only' });
    const db = getDbSync();
    const { business_description, year_established, employee_count, annual_turnover, certifications, service_areas, keywords, website, bank_name, bank_account, bank_ifsc, category_ids } = req.body;

    db.prepare(`UPDATE seller_profiles SET business_description = COALESCE(?, business_description), year_established = COALESCE(?, year_established), employee_count = COALESCE(?, employee_count), annual_turnover = COALESCE(?, annual_turnover), certifications = COALESCE(?, certifications), service_areas = COALESCE(?, service_areas), keywords = COALESCE(?, keywords), website = COALESCE(?, website), bank_name = COALESCE(?, bank_name), bank_account = COALESCE(?, bank_account), bank_ifsc = COALESCE(?, bank_ifsc) WHERE user_id = ?`).run(business_description, year_established, employee_count, annual_turnover, certifications, service_areas, keywords, website, bank_name, bank_account, bank_ifsc, req.user.id);

    if (category_ids && Array.isArray(category_ids)) {
      db.prepare('DELETE FROM seller_categories WHERE seller_id = ?').run(req.user.id);
      category_ids.forEach(catId => {
        db.prepare('INSERT OR IGNORE INTO seller_categories (seller_id, category_id) VALUES (?, ?)').run(req.user.id, catId);
      });
    }

    res.json({ message: 'Seller profile updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update seller profile' });
  }
});

router.post('/kyc', authenticate, (req, res) => {
  try {
    const db = getDbSync();
    db.prepare("UPDATE users SET kyc_status = 'submitted', updated_at = datetime('now') WHERE id = ?").run(req.user.id);
    res.json({ message: 'KYC submitted for verification' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to submit KYC' });
  }
});

module.exports = router;
