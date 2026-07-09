const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const DB_PATH = path.resolve(__dirname, process.env.DB_PATH || './procuretrack.db');

let db = null;

// sql.js wrapper to match better-sqlite3 API style
class DatabaseWrapper {
  constructor(sqlDb) {
    this.sqlDb = sqlDb;
  }

  prepare(sql) {
    const self = this;
    return {
      run(...params) {
        self.sqlDb.run(sql, params);
        self._save();
        return { changes: self.sqlDb.getRowsModified() };
      },
      get(...params) {
        const stmt = self.sqlDb.prepare(sql);
        stmt.bind(params);
        if (stmt.step()) {
          const row = stmt.getAsObject();
          stmt.free();
          return row;
        }
        stmt.free();
        return undefined;
      },
      all(...params) {
        const results = [];
        const stmt = self.sqlDb.prepare(sql);
        stmt.bind(params);
        while (stmt.step()) {
          results.push(stmt.getAsObject());
        }
        stmt.free();
        return results;
      }
    };
  }

  exec(sql) {
    this.sqlDb.exec(sql);
    this._save();
  }

  _save() {
    const data = this.sqlDb.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_PATH, buffer);
  }
}

async function getDatabase() {
  if (db) return db;

  const SQL = await initSqlJs();

  let sqlDb;
  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    sqlDb = new SQL.Database(buffer);
  } else {
    sqlDb = new SQL.Database();
  }

  db = new DatabaseWrapper(sqlDb);
  return db;
}

function getDbSync() {
  return db;
}

async function initializeDatabase() {
  const database = await getDatabase();

  database.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL,
      full_name TEXT NOT NULL,
      phone TEXT,
      company_name TEXT,
      company_type TEXT,
      gst_number TEXT,
      pan_number TEXT,
      aadhaar_number TEXT,
      address TEXT,
      city TEXT,
      state TEXT,
      pincode TEXT,
      profile_image TEXT,
      is_verified INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      kyc_status TEXT DEFAULT 'pending',
      trust_score REAL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      parent_id TEXT,
      icon TEXT,
      description TEXT,
      is_active INTEGER DEFAULT 1,
      sort_order INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (parent_id) REFERENCES categories(id)
    );

    CREATE TABLE IF NOT EXISTS seller_profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE NOT NULL,
      business_description TEXT,
      year_established INTEGER,
      employee_count TEXT,
      annual_turnover TEXT,
      certifications TEXT,
      service_areas TEXT,
      keywords TEXT,
      catalog_url TEXT,
      website TEXT,
      bank_name TEXT,
      bank_account TEXT,
      bank_ifsc TEXT,
      rating REAL DEFAULT 0,
      total_reviews INTEGER DEFAULT 0,
      total_orders INTEGER DEFAULT 0,
      bid_success_ratio REAL DEFAULT 0,
      subscription_plan TEXT DEFAULT 'free',
      subscription_expiry TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS seller_categories (
      seller_id TEXT NOT NULL,
      category_id TEXT NOT NULL,
      PRIMARY KEY (seller_id, category_id),
      FOREIGN KEY (seller_id) REFERENCES users(id),
      FOREIGN KEY (category_id) REFERENCES categories(id)
    );

    CREATE TABLE IF NOT EXISTS requirements (
      id TEXT PRIMARY KEY,
      buyer_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      requirement_type TEXT NOT NULL,
      category_id TEXT,
      subcategory_id TEXT,
      quantity INTEGER,
      unit TEXT,
      budget_min REAL,
      budget_max REAL,
      currency TEXT DEFAULT 'INR',
      delivery_location TEXT,
      delivery_city TEXT,
      delivery_state TEXT,
      delivery_pincode TEXT,
      deadline TEXT,
      delivery_timeline TEXT,
      specifications TEXT,
      urgency TEXT DEFAULT 'normal',
      visibility TEXT DEFAULT 'public',
      status TEXT DEFAULT 'open',
      total_quotations INTEGER DEFAULT 0,
      awarded_to TEXT,
      images TEXT,
      documents TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (buyer_id) REFERENCES users(id),
      FOREIGN KEY (category_id) REFERENCES categories(id)
    );

    CREATE TABLE IF NOT EXISTS requirement_items (
      id TEXT PRIMARY KEY,
      requirement_id TEXT NOT NULL,
      item_name TEXT NOT NULL,
      description TEXT,
      quantity INTEGER DEFAULT 1,
      unit TEXT,
      specifications TEXT,
      images TEXT,
      documents TEXT,
      budget_min REAL,
      budget_max REAL,
      sort_order INTEGER DEFAULT 0,
      FOREIGN KEY (requirement_id) REFERENCES requirements(id)
    );

    CREATE TABLE IF NOT EXISTS tenders (
      id TEXT PRIMARY KEY,
      requirement_id TEXT NOT NULL,
      tender_number TEXT UNIQUE NOT NULL,
      tender_type TEXT DEFAULT 'open',
      bid_type TEXT DEFAULT 'fixed',
      emd_amount REAL DEFAULT 0,
      emd_deadline TEXT,
      technical_bid_required INTEGER DEFAULT 0,
      pre_qualification TEXT,
      evaluation_criteria TEXT,
      terms_conditions TEXT,
      boq_file TEXT,
      tender_documents TEXT,
      opening_date TEXT,
      closing_date TEXT,
      bid_opening_date TEXT,
      status TEXT DEFAULT 'published',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (requirement_id) REFERENCES requirements(id)
    );

    CREATE TABLE IF NOT EXISTS quotations (
      id TEXT PRIMARY KEY,
      requirement_id TEXT NOT NULL,
      seller_id TEXT NOT NULL,
      total_amount REAL NOT NULL,
      tax_amount REAL DEFAULT 0,
      delivery_timeline TEXT,
      warranty_period TEXT,
      payment_terms TEXT,
      validity_period TEXT,
      notes TEXT,
      technical_document TEXT,
      catalog_file TEXT,
      images TEXT,
      status TEXT DEFAULT 'submitted',
      is_revised INTEGER DEFAULT 0,
      revision_of TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (requirement_id) REFERENCES requirements(id),
      FOREIGN KEY (seller_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS quotation_items (
      id TEXT PRIMARY KEY,
      quotation_id TEXT NOT NULL,
      requirement_item_id TEXT,
      item_name TEXT NOT NULL,
      quantity INTEGER DEFAULT 1,
      unit_price REAL NOT NULL,
      tax_rate REAL DEFAULT 0,
      total_price REAL NOT NULL,
      specifications TEXT,
      sort_order INTEGER DEFAULT 0,
      FOREIGN KEY (quotation_id) REFERENCES quotations(id)
    );

    CREATE TABLE IF NOT EXISTS reverse_auctions (
      id TEXT PRIMARY KEY,
      requirement_id TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      starting_price REAL NOT NULL,
      current_lowest REAL,
      min_decrement REAL DEFAULT 1,
      auto_extend INTEGER DEFAULT 1,
      extend_minutes INTEGER DEFAULT 5,
      status TEXT DEFAULT 'scheduled',
      winner_id TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (requirement_id) REFERENCES requirements(id)
    );

    CREATE TABLE IF NOT EXISTS auction_bids (
      id TEXT PRIMARY KEY,
      auction_id TEXT NOT NULL,
      seller_id TEXT NOT NULL,
      bid_amount REAL NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (auction_id) REFERENCES reverse_auctions(id),
      FOREIGN KEY (seller_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      order_number TEXT UNIQUE NOT NULL,
      requirement_id TEXT NOT NULL,
      quotation_id TEXT,
      buyer_id TEXT NOT NULL,
      seller_id TEXT NOT NULL,
      total_amount REAL NOT NULL,
      tax_amount REAL DEFAULT 0,
      status TEXT DEFAULT 'placed',
      payment_status TEXT DEFAULT 'pending',
      delivery_address TEXT,
      expected_delivery TEXT,
      actual_delivery TEXT,
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (requirement_id) REFERENCES requirements(id),
      FOREIGN KEY (buyer_id) REFERENCES users(id),
      FOREIGN KEY (seller_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      payer_id TEXT NOT NULL,
      payee_id TEXT NOT NULL,
      amount REAL NOT NULL,
      payment_type TEXT DEFAULT 'full',
      payment_method TEXT,
      transaction_id TEXT,
      status TEXT DEFAULT 'pending',
      escrow_status TEXT,
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (order_id) REFERENCES orders(id)
    );

    CREATE TABLE IF NOT EXISTS wallets (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE NOT NULL,
      balance REAL DEFAULT 0,
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS wallet_transactions (
      id TEXT PRIMARY KEY,
      wallet_id TEXT NOT NULL,
      amount REAL NOT NULL,
      type TEXT NOT NULL,
      description TEXT,
      reference_id TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (wallet_id) REFERENCES wallets(id)
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      requirement_id TEXT,
      participant1_id TEXT NOT NULL,
      participant2_id TEXT NOT NULL,
      last_message TEXT,
      last_message_at TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (participant1_id) REFERENCES users(id),
      FOREIGN KEY (participant2_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      sender_id TEXT NOT NULL,
      content TEXT NOT NULL,
      message_type TEXT DEFAULT 'text',
      file_url TEXT,
      is_read INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (conversation_id) REFERENCES conversations(id),
      FOREIGN KEY (sender_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT,
      type TEXT DEFAULT 'info',
      reference_id TEXT,
      reference_type TEXT,
      is_read INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      reviewer_id TEXT NOT NULL,
      reviewee_id TEXT NOT NULL,
      rating INTEGER NOT NULL,
      title TEXT,
      comment TEXT,
      response TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (order_id) REFERENCES orders(id)
    );

    CREATE TABLE IF NOT EXISTS contracts (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      contract_type TEXT,
      title TEXT NOT NULL,
      description TEXT,
      document_url TEXT,
      start_date TEXT,
      end_date TEXT,
      value REAL,
      status TEXT DEFAULT 'draft',
      signed_by_buyer INTEGER DEFAULT 0,
      signed_by_seller INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (order_id) REFERENCES orders(id)
    );

    CREATE TABLE IF NOT EXISTS disputes (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      raised_by TEXT NOT NULL,
      reason TEXT NOT NULL,
      description TEXT,
      status TEXT DEFAULT 'open',
      resolution TEXT,
      resolved_by TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      resolved_at TEXT,
      FOREIGN KEY (order_id) REFERENCES orders(id)
    );

    CREATE TABLE IF NOT EXISTS requirement_invitations (
      id TEXT PRIMARY KEY,
      requirement_id TEXT NOT NULL,
      seller_id TEXT NOT NULL,
      status TEXT DEFAULT 'pending',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (requirement_id) REFERENCES requirements(id),
      FOREIGN KEY (seller_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS subscription_plans (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      price_monthly REAL,
      price_yearly REAL,
      max_leads_per_month INTEGER,
      max_quotations_per_month INTEGER,
      features TEXT,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at TEXT DEFAULT (datetime('now'))
    );
  `);

  // Migrations for existing databases
  const riCols = database.prepare("PRAGMA table_info(requirement_items)").all().map(c => c.name);
  if (!riCols.includes('images')) database.exec("ALTER TABLE requirement_items ADD COLUMN images TEXT");
  if (!riCols.includes('documents')) database.exec("ALTER TABLE requirement_items ADD COLUMN documents TEXT");
  if (!riCols.includes('budget_min')) database.exec("ALTER TABLE requirement_items ADD COLUMN budget_min REAL");
  if (!riCols.includes('budget_max')) database.exec("ALTER TABLE requirement_items ADD COLUMN budget_max REAL");

  console.log('Database initialized successfully');
  return database;
}

module.exports = { getDatabase, getDbSync, initializeDatabase };
