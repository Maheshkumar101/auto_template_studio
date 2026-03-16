/**
 * src/routes/tokenRoutes.js
 *
 * Manual token refresh. Call this before the stored token expires (~every 55 days).
 * Intended for operator use or a cron job hitting POST /api/tokens/refresh/:orgId.
 */

const { Router } = require('express');
const { refreshToken } = require('../services/instagramService');

const router = Router();

router.post('/refresh/:orgId', async (req, res, next) => {
    try {
        await refreshToken(req.params.orgId);
        res.status(200).json({ message: 'Instagram token refreshed successfully' });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
