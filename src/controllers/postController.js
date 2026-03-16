/**
 * src/controllers/postController.js
 *
 * Handles POST /api/posts/upload
 *
 * Orchestrates the full caption pipeline:
 *   Upload → Load Brand → Create Post → Generate Caption →
 *   Validate (retry once) → Update Post → Send to OpenClaw
 *
 * Responds 202 Accepted immediately once the post is in pending_approval state,
 * because the actual publish happens asynchronously via the OpenClaw webhook.
 */

const prisma = require('../config/database');
const brandService = require('../services/brandService');
const captionService = require('../services/captionService');
const validationService = require('../services/validationService');
const openclawService = require('../services/openclawService');
const { buildPublicUrl } = require('../utils/fileUpload');

/**
 * Run caption generation + validation with one automatic retry on failure.
 * @param {object} org
 * @param {string} imageUrl
 * @returns {Promise<{ caption: string, validationErrors: string[] }>}
 */
async function generateAndValidate(org, imageUrl) {
    let caption = await captionService.generateCaption(org, imageUrl);
    let result = validationService.validate(caption, org);

    if (!result.valid) {
        // One automatic retry
        console.log('[postController] Validation failed, regenerating caption once...', result.errors);
        caption = await captionService.generateCaption(org, imageUrl);
        result = validationService.validate(caption, org);
    }

    return { caption, validationErrors: result.valid ? [] : result.errors };
}

/**
 * POST /api/posts/upload
 * Body (multipart/form-data): image (file), org_id (string)
 */
async function uploadPost(req, res, next) {
    try {
        const { org_id } = req.body;

        if (!org_id) {
            return res.status(400).json({ error: 'org_id is required' });
        }
        if (!req.file) {
            return res.status(400).json({ error: 'Image file is required' });
        }

        // 1. Build public image URL
        const imageUrl = buildPublicUrl(req.file.filename);

        // 2. Load organization brand profile
        const org = await brandService.getOrgProfile(org_id);

        // 3. Create a draft post record
        const post = await prisma.post.create({
            data: {
                org_id,
                image_url: imageUrl,
                status: 'draft',
            },
        });

        // 4. Generate + validate caption (with one retry)
        const { caption, validationErrors } = await generateAndValidate(org, imageUrl);

        if (validationErrors.length > 0) {
            // Both attempts failed — mark post as failed and return error details
            await prisma.post.update({
                where: { id: post.id },
                data: { status: 'failed' },
            });
            return res.status(422).json({
                error: 'Caption validation failed after regeneration',
                postId: post.id,
                validationErrors,
            });
        }

        // 5. Persist validated caption and advance status
        const updatedPost = await prisma.post.update({
            where: { id: post.id },
            data: {
                caption,
                status: 'pending_approval',
            },
        });

        // 6. Create pending approval record
        await prisma.approval.create({
            data: {
                post_id: post.id,
                decision: 'pending',
            },
        });

        // 7. Send preview to OpenClaw
        await openclawService.sendPreview(updatedPost, org);

        return res.status(202).json({
            message: 'Post created and sent to OpenClaw for approval',
            postId: post.id,
            status: 'pending_approval',
            caption,
        });
    } catch (err) {
        next(err);
    }
}

module.exports = { uploadPost };
