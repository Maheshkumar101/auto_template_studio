/**
 * src/routes/healthRoutes.js
 */

const { Router } = require('express');

const router = Router();

router.get('/', (_req, res) => {
    res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

module.exports = router;
