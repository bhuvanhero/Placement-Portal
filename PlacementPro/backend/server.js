const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET','POST'] }
});

// ─── MIDDLEWARE ───────────────────────────────────────────────
app.use(cors({ origin: '*', credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve uploaded files
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Serve frontend statically
app.use(express.static(path.join(__dirname, '../frontend')));

// ─── ROUTES ──────────────────────────────────────────────────
app.use('/api/auth',    require('./routes/auth'));
app.use('/api/tpo',     require('./routes/tpo'));
app.use('/api/student', require('./routes/student'));
app.use('/api/alumni',  require('./routes/alumni'));
app.use('/api/public',  require('./routes/public'));

// ─── HEALTH CHECK ────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'PlacementPro API running ✅', timestamp: new Date().toISOString() });
});

// ─── SOCKET.IO ───────────────────────────────────────────────
io.on('connection', (socket) => {
  console.log(`🔌 Client connected: ${socket.id}`);

  socket.on('join-room', (userId) => {
    socket.join(`user-${userId}`);
    console.log(`User ${userId} joined their room`);
  });

  socket.on('disconnect', () => {
    console.log(`❌ Client disconnected: ${socket.id}`);
  });
});

// Export io for use in routes
app.set('io', io);

// ─── ERROR HANDLER ───────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error'
  });
});

// 404 handler for API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({ success: false, message: 'API route not found' });
});

// Serve public profile HTML (destined for QR scans)
app.get('/public/profile/:studentId', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/public/profile.html'));
});

// Serve frontend for all other routes (SPA fallback)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// ─── START SERVER ────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`
  ╔══════════════════════════════════════════╗
  ║   PlacementPro Server Running            ║
  ║   http://localhost:${PORT}                  ║
  ║   Environment: ${process.env.NODE_ENV || 'development'}            ║
  ╚══════════════════════════════════════════╝
  `);
});

module.exports = { app, io };
