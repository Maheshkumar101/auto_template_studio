/**
 * src/controllers/webhookController.js
 *
 * Handles POST /api/webhook/openclaw
 *
 * Receives the approval decision from OpenClaw and dispatches accordingly:
 *   - "approve"     → publish to Instagram via Meta Graph API
 *   - "regenerate"  → re-run the caption pipeline and re-send to OpenClaw
 *   - "reject"      → mark post as rejected, no further action
 *
 * NOTE: The validateSignature middleware already verified the HMAC signature
 * and parsed req.body before this controller runs.
 */

const prisma = require('../config/database');
const brandService = require('../services/brandService');
const captionService = require('../services/captionService');
const validationService = require('../services/validationService');
const openclawService = require('../services/openclawService');
const instagramService = require('../services/instagramService');

/**
 * POST /api/webhook/openclaw
 * Body: { postId: string, decision: "approve"|"regenerate"|"reject", notes?: string }
 */
async function handleOpenClawCallback(req, res, next) {
    try {
        const { postId, decision, notes } = req.body;

        if (!postId || !decision) {
            return res.status(400).json({ error: 'postId and decision are required' });
        }

        const allowedDecisions = ['approve', 'regenerate', 'reject'];
        if (!allowedDecisions.includes(decision)) {
            return res.status(400).json({ error: `Invalid decision. Must be one of: ${allowedDecisions.join(', ')}` });
        }

        // Fetch the post
        const post = await prisma.post.findUnique({ where: { id: postId } });
        if (!post) {
            return res.status(404).json({ error: `Post not found: ${postId}` });
        }

        if (post.status !== 'pending_approval') {
            return res.status(409).json({
                error: `Post is not awaiting approval. Current status: ${post.status}`,
            });
        }

        // Update approval record
        await prisma.approval.update({
            where: { post_id: postId },
            data: {
                decision,
                reviewed_at: new Date(),
                notes: notes || null,
            },
        });

        // ── Dispatch based on decision ────────────────────────────────────────────

        if (decision === 'reject') {
            await prisma.post.update({ where: { id: postId }, data: { status: 'rejected' } });
            return res.status(200).json({ message: 'Post rejected. No further action.' });
        }

        if (decision === 'approve') {
            await prisma.post.update({ where: { id: postId }, data: { status: 'approved' } });

            let mediaId;
            try {
                mediaId = await instagramService.publishPost(post);
            } catch (publishErr) {
                // Mark failed so operators can retry manually
                await prisma.post.update({ where: { id: postId }, data: { status: 'failed' } });
                console.error('[webhookController] Instagram publish failed:', publishErr.message);
                return next(publishErr);
            }

            return res.status(200).json({ message: 'Post published to Instagram', mediaId });
        }

        if (decision === 'regenerate') {
            await prisma.post.update({ where: { id: postId }, data: { status: 'regenerating' } });

            const org = await brandService.getOrgProfile(post.org_id);

            // Generate new caption
            let caption = await captionService.generateCaption(org, post.image_url);
            let result = validationService.validate(caption, org);

            if (!result.valid) {
                // One retry
                caption = await captionService.generateCaption(org, post.image_url);
                result = validationService.validate(caption, org);
            }

            if (!result.valid) {
                await prisma.post.update({ where: { id: postId }, data: { status: 'failed' } });
                return res.status(422).json({
                    error: 'Caption regeneration failed validation twice',
                    validationErrors: result.errors,
                });
            }

            // Persist new caption and reset status
            const updatedPost = await prisma.post.update({
                where: { id: postId },
                data: { caption, status: 'pending_approval' },
            });

            // Reset approval record to pending
            await prisma.approval.update({
                where: { post_id: postId },
                data: { decision: 'pending', reviewed_at: null, notes: null },
            });

            // Re-send to OpenClaw
            await openclawService.sendPreview(updatedPost, org);

            return res.status(200).json({
                message: 'Caption regenerated and re-sent to OpenClaw for approval',
                postId,
                caption,
            });
        }
    } catch (err) {
        next(err);
    }
}

module.exports = { handleOpenClawCallback };
