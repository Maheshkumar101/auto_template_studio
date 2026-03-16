/**
 * src/app.js
 *
 * Express application setup.
 * - Registers global middleware (logger, JSON parser, static files).
 * - Mounts all route groups.
 * - Registers centralised error handler last.
 *
 * NOTE: The webhook route intentionally bypasses express.json() because
 * validateSignature middleware collects the raw body stream itself.
 */

require('dotenv').config();
require('./config/env'); // Validate environment variables at boot

const path = require('path');
const express = require('express');

const requestLogger = require('./middleware/requestLogger');
const errorHandler = require('./middleware/errorHandler');

const healthRoutes = require('./routes/healthRoutes');
const postRoutes = require('./routes/postRoutes');
const captionRoutes = require('./routes/captionRoutes');
const webhookRoutes = require('./routes/webhookRoutes');
const tokenRoutes = require('./routes/tokenRoutes');
const env = require('./config/env');

const app = express();

// ── Global middleware ─────────────────────────────────────────────────────────
app.use(requestLogger);

// Serve uploaded images as static files.
// e.g. https://your-domain.com/uploads/1709000000000-photo.jpg
app.use('/uploads', express.static(path.resolve(env.UPLOAD_DIR)));

// Parse JSON bodies for all routes EXCEPT the webhook (which needs raw body).
// The webhook route handles its own body parsing inside validateSignature.
app.use((req, res, next) => {
    if (req.path.startsWith('/api/webhook')) return next();
    express.json()(req, res, next);
});

// ── Routes ───────────────────────────────────────────────────────────────────
app.use('/health', healthRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/caption', captionRoutes);
app.use('/api/webhook', webhookRoutes);
app.use('/api/tokens', tokenRoutes);

// 404 handler for unknown routes
app.use((_req, res) => {
    res.status(404).json({ error: 'Not Found' });
});

// ── Centralised error handler (must be last) ──────────────────────────────────
app.use(errorHandler);

module.exports = app;
