const { initializeDatabase, getDbSync } = require('./database');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

const id = () => uuidv4();
const hash = (p) => bcrypt.hashSync(p, 10);

async function seed() {
  await initializeDatabase();
  const db = getDbSync();

  console.log('Clearing existing data...');
  const tables = ['wallet_transactions','wallets','messages','conversations','notifications','auction_bids','reverse_auctions','quotation_items','quotations','requirement_items','requirement_invitations','tenders','payments','orders','reviews','contracts','disputes','seller_categories','seller_profiles','categories','users','subscription_plans'];
  tables.forEach(t => { try { db.exec(`DELETE FROM ${t}`); } catch(e) {} });

  console.log('Seeding categories...');
  const categories = [
    { id: id(), name: 'Electronics & IT', slug: 'electronics-it', icon: 'Monitor' },
    { id: id(), name: 'Furniture & Interiors', slug: 'furniture-interiors', icon: 'Armchair' },
    { id: id(), name: 'Civil & Construction', slug: 'civil-construction', icon: 'Building2' },
    { id: id(), name: 'Industrial & Machinery', slug: 'industrial-machinery', icon: 'Cog' },
    { id: id(), name: 'Electrical & Wiring', slug: 'electrical-wiring', icon: 'Zap' },
    { id: id(), name: 'Office Supplies', slug: 'office-supplies', icon: 'Paperclip' },
    { id: id(), name: 'Professional Services', slug: 'professional-services', icon: 'Briefcase' },
    { id: id(), name: 'Consumer Goods & FMCG', slug: 'consumer-goods', icon: 'ShoppingBag' },
    { id: id(), name: 'Automotive & Transport', slug: 'automotive-transport', icon: 'Truck' },
    { id: id(), name: 'Healthcare & Medical', slug: 'healthcare-medical', icon: 'Heart' },
  ];

  categories.forEach((c, i) => {
    db.prepare('INSERT INTO categories (id, name, slug, parent_id, icon, sort_order) VALUES (?, ?, ?, ?, ?, ?)').run(c.id, c.name, c.slug, null, c.icon, i);
  });

  const subcats = [
    { name: 'Laptops & Computers', slug: 'laptops-computers', parent: 0 },
    { name: 'Printers & Scanners', slug: 'printers-scanners', parent: 0 },
    { name: 'Networking Equipment', slug: 'networking-equipment', parent: 0 },
    { name: 'Software & Licenses', slug: 'software-licenses', parent: 0 },
    { name: 'Office Chairs', slug: 'office-chairs', parent: 1 },
    { name: 'Office Tables', slug: 'office-tables', parent: 1 },
    { name: 'Modular Kitchen', slug: 'modular-kitchen', parent: 1 },
    { name: 'Interior Design', slug: 'interior-design', parent: 1 },
    { name: 'Civil Contractor', slug: 'civil-contractor', parent: 2 },
    { name: 'RCC Work', slug: 'rcc-work', parent: 2 },
    { name: 'Painting & Waterproofing', slug: 'painting-waterproofing', parent: 2 },
    { name: 'Plumbing', slug: 'plumbing', parent: 2 },
    { name: 'CNC Machines', slug: 'cnc-machines', parent: 3 },
    { name: 'Fabrication', slug: 'fabrication', parent: 3 },
    { name: 'Generators', slug: 'generators', parent: 3 },
    { name: 'Wiring & Cables', slug: 'wiring-cables', parent: 4 },
    { name: 'Panels & Switchgear', slug: 'panels-switchgear', parent: 4 },
    { name: 'LED & Lighting', slug: 'led-lighting', parent: 4 },
    { name: 'Stationery', slug: 'stationery', parent: 5 },
    { name: 'Packaging Material', slug: 'packaging-material', parent: 5 },
    { name: 'IT Consulting', slug: 'it-consulting', parent: 6 },
    { name: 'Legal Services', slug: 'legal-services', parent: 6 },
    { name: 'CA & Accounting', slug: 'ca-accounting', parent: 6 },
    { name: 'Manpower & HR', slug: 'manpower-hr', parent: 6 },
  ];

  const subcatIds = [];
  subcats.forEach((s, i) => {
    const sid = id();
    subcatIds.push(sid);
    db.prepare('INSERT INTO categories (id, name, slug, parent_id, icon, sort_order) VALUES (?, ?, ?, ?, ?, ?)').run(sid, s.name, s.slug, categories[s.parent].id, null, 100 + i);
  });

  console.log('Seeding users...');
  const adminId = id();
  const buyer1Id = id(), buyer2Id = id(), buyer3Id = id();
  const seller1Id = id(), seller2Id = id(), seller3Id = id(), seller4Id = id(), seller5Id = id();

  const users = [
    [adminId, 'admin@procuretrack.com', hash('admin123'), 'admin', 'Platform Admin', '9999999999', 'ProcureTrack', 'Platform', null, 'Mumbai', 'Maharashtra', '400001', 1, 'verified', 100],
    [buyer1Id, 'rajesh@buildersindia.com', hash('buyer123'), 'buyer', 'Rajesh Sharma', '9876543210', 'Sharma Builders Pvt Ltd', 'Enterprise', '27AAPCS1234A1Z5', 'Mumbai', 'Maharashtra', '400012', 1, 'verified', 85],
    [buyer2Id, 'priya@techcorp.in', hash('buyer123'), 'buyer', 'Priya Patel', '9876543211', 'TechCorp Solutions', 'Corporate', '07BBBPT5678B2Z3', 'Delhi', 'Delhi', '110001', 1, 'verified', 90],
    [buyer3Id, 'amit@greeninfra.com', hash('buyer123'), 'buyer', 'Amit Verma', '9876543212', 'Green Infrastructure Ltd', 'MSME', '29CCCPV9012C3Z1', 'Bangalore', 'Karnataka', '560001', 1, 'verified', 75],
    [seller1Id, 'furniture@officepro.in', hash('seller123'), 'seller', 'Vikram Singh', '9812345001', 'OfficePro Furniture', 'Manufacturer', '27DDDPS3456D4Z9', 'Pune', 'Maharashtra', '411001', 1, 'verified', 92],
    [seller2Id, 'sales@techsupply.com', hash('seller123'), 'seller', 'Sneha Reddy', '9812345002', 'TechSupply India', 'Distributor', '36EEEPS7890E5Z7', 'Hyderabad', 'Telangana', '500001', 1, 'verified', 88],
    [seller3Id, 'info@civilworks.in', hash('seller123'), 'seller', 'Manoj Kumar', '9812345003', 'CivilWorks Contractors', 'Contractor', '07FFFPK1234F6Z5', 'Delhi', 'Delhi', '110045', 1, 'verified', 85],
    [seller4Id, 'contact@electrapower.com', hash('seller123'), 'seller', 'Deepak Joshi', '9812345004', 'ElectraPower Solutions', 'Service Provider', '27GGGPJ5678G7Z3', 'Mumbai', 'Maharashtra', '400078', 1, 'verified', 80],
    [seller5Id, 'sales@interiorcraft.in', hash('seller123'), 'seller', 'Anita Deshmukh', '9812345005', 'InteriorCraft Design Studio', 'Service Provider', '27HHHPD9012H8Z1', 'Pune', 'Maharashtra', '411038', 1, 'verified', 95],
  ];

  users.forEach(u => {
    db.prepare('INSERT INTO users (id, email, password, role, full_name, phone, company_name, company_type, gst_number, city, state, pincode, is_verified, kyc_status, trust_score) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(...u);
  });

  // Wallets
  [adminId, buyer1Id, buyer2Id, buyer3Id, seller1Id, seller2Id, seller3Id, seller4Id, seller5Id].forEach(uid => {
    db.prepare('INSERT INTO wallets (id, user_id, balance) VALUES (?, ?, ?)').run(id(), uid, Math.floor(Math.random() * 50000) + 10000);
  });

  // Seller profiles
  console.log('Seeding seller profiles...');
  const profiles = [
    [id(), seller1Id, 'Premium office furniture manufacturer. 20+ years experience.', 2003, '50-100', '5-10 Cr', 'office furniture,chairs,tables,modular,ergonomic', 'Mumbai,Pune,Maharashtra,Pan India', 4.5, 120, 89, 0.72],
    [id(), seller2Id, 'Leading IT hardware distributor. HP, Dell, Lenovo authorized.', 2010, '20-50', '10-25 Cr', 'laptops,computers,printers,networking,IT hardware', 'Pan India', 4.3, 95, 156, 0.68],
    [id(), seller3Id, 'Experienced civil contractor. Residential & commercial projects.', 1998, '100-500', '25-50 Cr', 'civil,construction,contractor,RCC,building', 'Delhi NCR,North India', 4.1, 45, 32, 0.80],
    [id(), seller4Id, 'Complete electrical solutions - wiring, panels, solar.', 2012, '10-20', '2-5 Cr', 'electrical,wiring,panels,LED,solar,switchgear', 'Mumbai,Pune,Maharashtra', 4.0, 38, 52, 0.65],
    [id(), seller5Id, 'Award-winning interior design studio.', 2015, '20-50', '5-10 Cr', 'interior design,modular kitchen,painting,decor', 'Pune,Mumbai,Maharashtra', 4.8, 67, 45, 0.85],
  ];
  profiles.forEach(p => {
    db.prepare('INSERT INTO seller_profiles (id, user_id, business_description, year_established, employee_count, annual_turnover, keywords, service_areas, rating, total_reviews, total_orders, bid_success_ratio) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(...p);
  });

  // Seller categories
  [[seller1Id, 1],[seller2Id, 0],[seller3Id, 2],[seller4Id, 4],[seller5Id, 1],[seller5Id, 2]].forEach(([sid, ci]) => {
    db.prepare('INSERT INTO seller_categories (seller_id, category_id) VALUES (?, ?)').run(sid, categories[ci].id);
  });

  console.log('Seeding requirements...');
  const req1Id = id(), req2Id = id(), req3Id = id(), req4Id = id(), req5Id = id(), req6Id = id();

  const reqs = [
    [req1Id, buyer1Id, '40 Ergonomic Office Chairs for New Office', 'Need high-quality ergonomic office chairs with lumbar support for BKC office.', 'single_product', categories[1].id, subcatIds[4], 40, 'pieces', 8000, 15000, 'BKC, Mumbai', 'Mumbai', 'Maharashtra', '400051', '2026-06-15', '15 days', 'Ergonomic, mesh back, adjustable height, 120kg capacity, 3yr warranty', 'normal', 'public', 'open', 3, '2026-05-20 10:00:00'],
    [req2Id, buyer2Id, 'IT Infrastructure - 50 Laptops + Networking', 'Complete IT setup for new branch office.', 'multi_product', categories[0].id, subcatIds[0], null, null, 2000000, 3500000, 'CP, Delhi', 'Delhi', 'Delhi', '110001', '2026-06-30', '30 days', 'i5 12th gen, 16GB RAM, 512GB SSD. Managed switches, APs, cabling', 'urgent', 'public', 'open', 2, '2026-05-18 14:30:00'],
    [req3Id, buyer1Id, 'Building Painting & Waterproofing - 5 Floor Commercial', 'Exterior+interior painting, terrace waterproofing.', 'service', categories[2].id, subcatIds[10], null, null, 500000, 1200000, 'Andheri East, Mumbai', 'Mumbai', 'Maharashtra', '400069', '2026-07-01', '45 days', 'Weather-proof exterior, premium emulsion interior, 10yr waterproofing warranty', 'normal', 'public', 'open', 2, '2026-05-19 09:15:00'],
    [req4Id, buyer3Id, 'Solar Power Installation - 100KW Commercial', '100KW grid-tied solar with net metering for factory.', 'tender', categories[4].id, subcatIds[17], null, null, 4000000, 6000000, 'Peenya, Bangalore', 'Bangalore', 'Karnataka', '560058', '2026-07-15', '60 days', 'Tier-1 panels, 25yr warranty, 5yr AMC, MNRE approved', 'normal', 'public', 'open', 1, '2026-05-17 11:00:00'],
    [req5Id, buyer2Id, 'Complete Interior Design - 5000 sq ft Office', 'Modern collaborative workspace with meeting rooms and cafeteria.', 'service', categories[1].id, subcatIds[7], null, null, 3000000, 5000000, 'Gurugram', 'Gurugram', 'Haryana', '122001', '2026-08-01', '90 days', 'Modern design, modular furniture, false ceiling, flooring, electrical', 'normal', 'public', 'open', 1, '2026-05-16 16:45:00'],
    [req6Id, buyer3Id, 'Annual Stationery Supply Contract', 'Vendor for annual stationery supply across 3 locations.', 'single_product', categories[5].id, subcatIds[18], null, null, 200000, 500000, 'Bangalore', 'Bangalore', 'Karnataka', '560001', '2026-06-10', '12 months', 'Monthly supply, multiple delivery points, 30-day credit', 'normal', 'public', 'open', 0, '2026-05-21 08:30:00'],
  ];

  reqs.forEach(r => {
    db.prepare('INSERT INTO requirements (id, buyer_id, title, description, requirement_type, category_id, subcategory_id, quantity, unit, budget_min, budget_max, delivery_location, delivery_city, delivery_state, delivery_pincode, deadline, delivery_timeline, specifications, urgency, visibility, status, total_quotations, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(...r);
  });

  // Multi-product items
  [
    [id(), req2Id, 'Business Laptops', 'i5 12th Gen, 16GB, 512GB SSD, 14" FHD', 50, 'units', 'HP/Dell/Lenovo, Win11 Pro, 3yr warranty', 0],
    [id(), req2Id, 'Managed Network Switches', '24-port Gigabit managed', 5, 'units', 'PoE+, VLAN, Cisco/HP/Aruba', 1],
    [id(), req2Id, 'Wireless Access Points', 'Wi-Fi 6 enterprise APs', 10, 'units', 'Ubiquiti/Cisco/Aruba, ceiling mount', 2],
    [id(), req2Id, 'Structured Cabling', 'Cat6A with patch panels', 1, 'lot', 'Complete for 50 nodes + 10 APs', 3],
  ].forEach(item => {
    db.prepare('INSERT INTO requirement_items (id, requirement_id, item_name, description, quantity, unit, specifications, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(...item);
  });

  console.log('Seeding quotations...');
  const quots = [
    [id(), req1Id, seller1Id, 440000, 79200, '12 days', '3 years', '50% advance, 50% delivery', '30 days', 'Premium ergonomic with lumbar support. Installation included.', 'submitted', '2026-05-21 14:00:00'],
    [id(), req1Id, seller5Id, 520000, 93600, '18 days', '2 years', '30% advance, 70% delivery', '15 days', 'Imported ergonomic, premium mesh. Color customization available.', 'submitted', '2026-05-22 09:30:00'],
    [id(), req1Id, seller2Id, 480000, 86400, '10 days', '1 year', '100% on delivery', '15 days', 'Good quality, fast delivery.', 'submitted', '2026-05-22 15:00:00'],
    [id(), req2Id, seller2Id, 2850000, 513000, '25 days', '3 years on-site', '40/40/20 split', '30 days', 'HP EliteBook 840 G9 + Aruba networking. Installation + 3yr AMC.', 'submitted', '2026-05-20 11:00:00'],
    [id(), req2Id, seller4Id, 3100000, 558000, '30 days', '2 years', '50% advance, 50% completion', '20 days', 'Dell Latitude + complete networking.', 'submitted', '2026-05-21 16:00:00'],
    [id(), req3Id, seller3Id, 850000, 153000, '40 days', '5 years waterproofing', '20/60/20 split', '45 days', 'Asian Paints premium. Sika waterproofing. Team of 20.', 'submitted', '2026-05-21 10:00:00'],
    [id(), req3Id, seller5Id, 980000, 176400, '35 days', '7 years waterproofing', '30/50/20 split', '30 days', 'Premium finish + texture. Dr Fixit. Design consultation included.', 'submitted', '2026-05-22 12:00:00'],
    [id(), req4Id, seller4Id, 5200000, 936000, '50 days', '5 years comprehensive', '30/40/30 split', '30 days', 'Jinko panels, Growatt inverters. BESCOM net metering setup.', 'submitted', '2026-05-20 14:00:00'],
    [id(), req5Id, seller5Id, 4200000, 756000, '75 days', '2 years DLP', '20/40/40 split', '30 days', 'Turnkey interior with 3D design walkthrough.', 'submitted', '2026-05-19 17:00:00'],
  ];

  quots.forEach(q => {
    db.prepare('INSERT INTO quotations (id, requirement_id, seller_id, total_amount, tax_amount, delivery_timeline, warranty_period, payment_terms, validity_period, notes, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(...q);
  });

  // Tender
  db.prepare("INSERT INTO tenders (id, requirement_id, tender_number, tender_type, bid_type, emd_amount, technical_bid_required, evaluation_criteria, terms_conditions, closing_date, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").run(id(), req4Id, 'TND-2026-SOLAR100', 'open', 'fixed', 100000, 1, 'Technical: 60%, Financial: 40%. Tier-1 panels required.', 'EMD via bank guarantee. Performance guarantee 10%.', '2026-07-01', 'published');

  // Subscription plans
  [[id(), 'Free', 'Basic access', 0, 0, 5, 5, '["View requirements","5 quotations/month","Basic profile"]'],
   [id(), 'Professional', 'For growing businesses', 1999, 19999, 50, 50, '["50 quotations/month","Priority listing","Verified badge","Analytics"]'],
   [id(), 'Enterprise', 'For large organizations', 9999, 99999, -1, -1, '["Unlimited quotations","Premium listing","Dedicated manager","API access"]']
  ].forEach(p => {
    db.prepare('INSERT INTO subscription_plans (id, name, description, price_monthly, price_yearly, max_leads_per_month, max_quotations_per_month, features) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(...p);
  });

  console.log('\n=== Database seeded successfully! ===\n');
  console.log('Login credentials:');
  console.log('  Admin:    admin@procuretrack.com / admin123');
  console.log('  Buyer 1:  rajesh@buildersindia.com / buyer123');
  console.log('  Buyer 2:  priya@techcorp.in / buyer123');
  console.log('  Buyer 3:  amit@greeninfra.com / buyer123');
  console.log('  Seller 1: furniture@officepro.in / seller123');
  console.log('  Seller 2: sales@techsupply.com / seller123');
  console.log('  Seller 3: info@civilworks.in / seller123');
  console.log('  Seller 4: contact@electrapower.com / seller123');
  console.log('  Seller 5: sales@interiorcraft.in / seller123');

  if (require.main === module) process.exit(0);
}

if (require.main === module) {
  seed().catch(err => { console.error('Seed failed:', err); process.exit(1); });
}
module.exports = seed;
