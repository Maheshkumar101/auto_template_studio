/**
 * src/routes/captionRoutes.js
 */

const { Router } = require('express');
const { generateCaption } = require('../controllers/captionController');

const router = Router();

// POST /api/caption
// Body (JSON): { description, postType, tone, platforms }
router.post('/', generateCaption);

module.exports = router;
