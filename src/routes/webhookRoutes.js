/**
 * src/routes/webhookRoutes.js
 *
 * NOTE: validateSignature middleware reads the raw body stream, so this route
 * must NOT be behind express.json() — that is handled inside the middleware.
 */

const { Router } = require('express');
const validateSignature = require('../middleware/validateSignature');
const { handleOpenClawCallback } = require('../controllers/webhookController');

const router = Router();

// POST /api/webhook/openclaw
router.post('/openclaw', validateSignature, handleOpenClawCallback);

module.exports = router;
