# ThikSeLagao.com - B2B Procurement Marketplace

A full-featured B2B procurement platform where buyers post requirements and sellers submit quotations. Built with Node.js, Express, and SQLite.

## Features

- **Buyer**: Post single/multi-product requirements with photos, documents, per-item budgets
- **Seller**: Browse requirements, submit item-wise quotations, view/edit/cancel quotations
- **Multi-Product**: Per-item photos, documents, specifications, budget ranges
- **Quotation Engine**: Item-wise pricing with GST, auto-calculated totals
- **Tender Management**: Formal RFQs with Q&A technical responses
- **Order Lifecycle**: Award, confirm, payment (escrow), delivery tracking
- **Reverse Auctions**: Real-time bidding
- **Chat**: Buyer-seller messaging
- **Admin Panel**: User management, KYC verification
- **Notifications**: Real-time alerts

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Seed demo data (optional - creates sample buyers, sellers, requirements)
node seed.js

# 3. Start server
node server.js
```

Open **http://localhost:5000** in your browser.

## Demo Logins

| Role   | Email                      | Password  |
|--------|----------------------------|-----------|
| Admin  | admin@procuretrack.com     | admin123  |
| Buyer  | rajesh@buildersindia.com   | buyer123  |
| Seller | furniture@officepro.in     | seller123 |

## Tech Stack

- **Backend**: Node.js + Express
- **Database**: SQLite via sql.js (zero setup, file-based)
- **Frontend**: Vanilla JS SPA + Tailwind CSS (CDN)
- **File Uploads**: Multer (stored in `uploads/` folder)

## Requirements

- Node.js 18+ (https://nodejs.org)

That's it. No database server, no build tools, no Docker needed.
