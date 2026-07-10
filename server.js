const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const multer = require('multer');
require('dotenv').config();

const { initializeDatabase, getDbSync } = require('./database');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// File upload
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, 'uploads')),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`)
});
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } });

app.post('/api/upload', upload.array('files', 10), (req, res) => {
  if (!req.files || req.files.length === 0) return res.status(400).json({ error: 'No files' });
  res.json({ urls: req.files.map(f => `/uploads/${f.filename}`) });
});

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/categories', require('./routes/categories'));
app.use('/api/requirements', require('./routes/requirements'));
app.use('/api/quotations', require('./routes/quotations'));
app.use('/api/tenders', require('./routes/tenders'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/chat', require('./routes/chat'));
app.use('/api/auctions', require('./routes/auctions'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/reviews', require('./routes/reviews'));
app.use('/api/disputes', require('./routes/disputes'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/search', require('./routes/search'));

// Serve frontend static
app.use(express.static(path.join(__dirname, 'public')));
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  }
});

// Socket.IO
const onlineUsers = new Map();
io.on('connection', (socket) => {
  socket.on('join', (userId) => { onlineUsers.set(userId, socket.id); socket.userId = userId; });
  socket.on('send_message', (data) => {
    const recipientSocket = onlineUsers.get(data.recipient_id);
    if (recipientSocket) io.to(recipientSocket).emit('new_message', data);
  });
  socket.on('auction_bid', (data) => { io.emit(`auction_${data.auction_id}`, data); });
  socket.on('disconnect', () => { if (socket.userId) onlineUsers.delete(socket.userId); });
});

// Start
async function start() {
  await initializeDatabase();
  // Auto-seed if database is empty or FORCE_SEED is set
  const db = getDbSync();
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get();
  if (userCount.count === 0 || process.env.FORCE_SEED === '1') {
    console.log('Running seed...');
    await require('./seed')();
  }
  const PORT = process.env.PORT || 5000;
  server.listen(PORT, () => {
    console.log(`ProcureTrack running at http://localhost:${PORT}`);
  });
}

start().catch(err => { console.error('Startup failed:', err); process.exit(1); });
