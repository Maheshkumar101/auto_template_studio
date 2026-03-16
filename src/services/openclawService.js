/**
 * src/services/openclawService.js
 *
 * Sends a preview payload to the configured OpenClaw webhook endpoint.
 *
 * Assumption: OpenClaw is an external approval service that accepts a JSON
 * POST, reviews the content, and calls back our /api/webhook/openclaw route
 * with a decision. No official OpenClaw SDK exists; this uses a standard
 * signed-webhook pattern.
 *
 * Outbound signature:
 *   Header: X-OpenClaw-Signature: sha256=<hmac-hex>
 *   Computed over the raw JSON body using OPENCLAW_WEBHOOK_SECRET.
 */

const crypto = require('crypto');
const axios = require('axios');
const env = require('../config/env');

/**
 * Sign a JSON payload with HMAC-SHA256.
 * @param {string} body - JSON string to sign.
 * @returns {string} Header value, e.g. "sha256=abc123..."
 */
function signPayload(body) {
    const digest = crypto
        .createHmac('sha256', env.OPENCLAW_WEBHOOK_SECRET)
        .update(body)
        .digest('hex');
    return `sha256=${digest}`;
}

/**
 * Send a post preview to OpenClaw for human/automated approval.
 * @param {object} post - Post row from the database.
 * @param {object} org  - Organization row (for context).
 * @returns {Promise<void>}
 * @throws {Error} If the HTTP request to OpenClaw fails.
 */
async function sendPreview(post, org) {
    const payload = {
        postId: post.id,
        orgId: org.id,
        orgName: org.name,
        imageUrl: post.image_url,
        caption: post.caption,
        // Callback URL that OpenClaw should POST the decision to.
        // Adjust if your framework exposes this dynamically.
        callbackUrl: `${env.PUBLIC_BASE_URL}/api/webhook/openclaw`,
    };

    const body = JSON.stringify(payload);
    const signature = signPayload(body);

    await axios.post(env.OPENCLAW_WEBHOOK_URL, payload, {
        headers: {
            'Content-Type': 'application/json',
            'X-OpenClaw-Signature': signature,
        },
        timeout: 10_000, // 10s timeout
    });
}

module.exports = { sendPreview };
