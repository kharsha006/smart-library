// server/server.js
// ─────────────────────────────────────────────────────────────
// Main Express Server — Smart Library Management System
// Uses sql.js (pure JS database — no build tools needed)
// ─────────────────────────────────────────────────────────────

const express = require('express');
const cors    = require('cors');
const path    = require('path');

const app  = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve frontend files from /public
app.use(express.static(path.join(__dirname, '..', 'public')));

// ─── Start: init DB first, then mount routes ─────────────────
async function start() {
  try {
    // 1. Initialize database (async because sql.js uses WASM)
    const { init } = require('./database');
    const dbHelper = await init();

    // 2. Pass db helper into routes via app.locals
    app.locals.db = dbHelper;

    // 3. Mount API routes
    app.use('/api/books',        require('./routes/books'));
    app.use('/api/members',      require('./routes/members'));
    app.use('/api/transactions', require('./routes/transactions'));

    // Health check
    app.get('/api/health', (req, res) => {
      res.json({ status: 'ok', message: 'LibraNet API running', time: new Date() });
    });

    // Catch-all — serve frontend for any non-API route
    app.get('*', (req, res) => {
      res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
    });

    // Global error handler
    app.use((err, req, res, next) => {
      console.error('Server Error:', err.message);
      res.status(500).json({ success: false, error: 'Internal server error' });
    });

    // 4. Start listening
    app.listen(PORT, () => {
      console.log('');
      console.log('  ╔══════════════════════════════════════════╗');
      console.log('  ║   📚  LibraNet Smart Library Running     ║');
      console.log(`  ║   🌐  http://localhost:${PORT}              ║`);
      console.log('  ║   🔌  API ready at /api                  ║');
      console.log('  ╚══════════════════════════════════════════╝');
      console.log('');
    });

  } catch (err) {
    console.error('❌ Failed to start server:', err.message);
    process.exit(1);
  }
}

start();
