/**
 * src/services/instagramService.js
 *
 * Publishes an image post to Instagram via the official Meta Graph API.
 *
 * Two-step process (as required by the Graph API):
 *   Step 1 — Create a media container:
 *     POST /{ig-user-id}/media
 *     Body: { image_url, caption, access_token }
 *     Returns: { id: creationId }
 *
 *   Step 2 — Publish the container:
 *     POST /{ig-user-id}/media_publish
 *     Body: { creation_id: creationId, access_token }
 *     Returns: { id: mediaId }
 *
 * Required Instagram permissions:
 *   - instagram_basic
 *   - instagram_content_publish
 *   - pages_read_engagement
 *
 * Token storage:
 *   Long-lived User/Page access tokens are stored in the instagram_tokens table.
 *   Tokens expire after ~60 days. Use the token refresh route to extend them.
 *
 * Token refresh:
 *   GET /oauth/access_token?grant_type=ig_refresh_token&access_token=<token>
 *   This endpoint returns a new long-lived token valid for another 60 days.
 *   See tokenService (called from POST /api/tokens/refresh/:orgId).
 */

const axios = require('axios');
const prisma = require('../config/database');
const env = require('../config/env');

const GRAPH_BASE = `${env.META_GRAPH_API_BASE}/${env.META_GRAPH_API_VERSION}`;

/**
 * Retrieve a valid (non-expired) Instagram token for the given org.
 * @param {string} orgId
 * @returns {Promise<object>} InstagramToken row.
 * @throws {Error} 404 if token not found, 401 if expired.
 */
async function getToken(orgId) {
    const tokenRow = await prisma.instagramToken.findUnique({ where: { org_id: orgId } });

    if (!tokenRow) {
        const err = new Error(`No Instagram token found for org: ${orgId}`);
        err.status = 404;
        throw err;
    }

    if (new Date(tokenRow.expires_at) <= new Date()) {
        const err = new Error(`Instagram token for org ${orgId} has expired. Refresh it via POST /api/tokens/refresh/${orgId}`);
        err.status = 401;
        throw err;
    }

    return tokenRow;
}

/**
 * Step 1: Create an Instagram media container.
 * @param {string} igUserId
 * @param {string} imageUrl  - Publicly accessible image URL.
 * @param {string} caption
 * @param {string} accessToken
 * @returns {Promise<string>} Creation ID (media container ID).
 */
async function createMediaContainer(igUserId, imageUrl, caption, accessToken) {
    const url = `${GRAPH_BASE}/${igUserId}/media`;

    const { data } = await axios.post(url, null, {
        params: {
            image_url: imageUrl,
            caption,
            access_token: accessToken,
        },
        timeout: 15_000,
    });

    if (!data?.id) {
        throw new Error(`Graph API did not return a creation ID. Response: ${JSON.stringify(data)}`);
    }

    return data.id;
}

/**
 * Step 2: Publish a media container.
 * @param {string} igUserId
 * @param {string} creationId
 * @param {string} accessToken
 * @returns {Promise<string>} Published media ID.
 */
async function publishMediaContainer(igUserId, creationId, accessToken) {
    const url = `${GRAPH_BASE}/${igUserId}/media_publish`;

    const { data } = await axios.post(url, null, {
        params: {
            creation_id: creationId,
            access_token: accessToken,
        },
        timeout: 15_000,
    });

    if (!data?.id) {
        throw new Error(`Graph API did not return a media ID after publish. Response: ${JSON.stringify(data)}`);
    }

    return data.id;
}

/**
 * Full publish flow: container creation → publish → DB update.
 * @param {object} post - Post row from the database.
 * @returns {Promise<string>} Published Instagram media ID.
 */
async function publishPost(post) {
    const tokenRow = await getToken(post.org_id);

    const creationId = await createMediaContainer(
        tokenRow.ig_user_id,
        post.image_url,
        post.caption,
        tokenRow.access_token
    );

    const mediaId = await publishMediaContainer(
        tokenRow.ig_user_id,
        creationId,
        tokenRow.access_token
    );

    // Update post record
    await prisma.post.update({
        where: { id: post.id },
        data: {
            status: 'published',
            published_at: new Date(),
        },
    });

    return mediaId;
}

/**
 * Refresh a long-lived Instagram token and update the DB.
 * Uses the official ig_refresh_token grant.
 * @param {string} orgId
 * @returns {Promise<void>}
 */
async function refreshToken(orgId) {
    const tokenRow = await prisma.instagramToken.findUnique({ where: { org_id: orgId } });

    if (!tokenRow) {
        const err = new Error(`No Instagram token found for org: ${orgId}`);
        err.status = 404;
        throw err;
    }

    const url = `${GRAPH_BASE}/refresh_access_token`;
    const { data } = await axios.get(url, {
        params: {
            grant_type: 'ig_refresh_token',
            access_token: tokenRow.access_token,
        },
        timeout: 10_000,
    });

    if (!data?.access_token) {
        throw new Error(`Token refresh failed. Response: ${JSON.stringify(data)}`);
    }

    // expires_in is in seconds
    const expiresAt = new Date(Date.now() + data.expires_in * 1000);

    await prisma.instagramToken.update({
        where: { org_id: orgId },
        data: {
            access_token: data.access_token,
            expires_at: expiresAt,
        },
    });
}

module.exports = { publishPost, refreshToken };
