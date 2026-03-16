/**
 * src/middleware/validateSignature.js
 *
 * Verifies the HMAC-SHA256 signature on inbound OpenClaw webhook callbacks.
 *
 * OpenClaw signs each callback with:
 *   X-OpenClaw-Signature: sha256=<hex-digest>
 *
 * We reproduce the digest using OPENCLAW_WEBHOOK_SECRET and the raw request
 * body, then compare with a timing-safe equal to prevent timing attacks.
 *
 * IMPORTANT: This middleware must be registered BEFORE express.json() for the
 * specific route so the rawBody is still available. We handle this by reading
 * the raw buffer ourselves via the 'data' event.
 */

const crypto = require('crypto');
const env = require('../config/env');

module.exports = function validateSignature(req, res, next) {
    const signature = req.headers['x-openclaw-signature'];

    if (!signature) {
        return res.status(401).json({ error: 'Missing X-OpenClaw-Signature header' });
    }

    // Collect raw body chunks
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
        const rawBody = Buffer.concat(chunks);

        // Attach parsed JSON to req.body so downstream handlers can use it
        try {
            req.body = JSON.parse(rawBody.toString('utf8'));
        } catch {
            return res.status(400).json({ error: 'Invalid JSON body' });
        }

        const expected = `sha256=${crypto
            .createHmac('sha256', env.OPENCLAW_WEBHOOK_SECRET)
            .update(rawBody)
            .digest('hex')}`;

        // Timing-safe comparison
        const sigBuffer = Buffer.from(signature);
        const expectedBuffer = Buffer.from(expected);

        if (
            sigBuffer.length !== expectedBuffer.length ||
            !crypto.timingSafeEqual(sigBuffer, expectedBuffer)
        ) {
            return res.status(401).json({ error: 'Invalid webhook signature' });
        }

        next();
    });

    req.on('error', (err) => next(err));
};
