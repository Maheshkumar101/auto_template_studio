/**
 * src/utils/fileUpload.js
 *
 * Multer configuration for local image uploads.
 * Saves files under UPLOAD_DIR with a timestamp-prefixed original filename.
 * Exports a helper to build the publicly accessible URL from a stored filename.
 *
 * Assumptions:
 *   - UPLOAD_DIR is served as a static directory by Express (see app.js).
 *   - PUBLIC_BASE_URL is an externally reachable base URL (e.g. https://your-domain.com).
 *   - Accepted mime types: image/jpeg, image/png, image/webp.
 *   - Max file size: 8 MB (Instagram limit for image posts).
 */

const path = require('path');
const fs = require('fs');
const multer = require('multer');
const env = require('../config/env');

// Ensure upload directory exists
const uploadDir = path.resolve(env.UPLOAD_DIR);
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB

const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => {
        const safeName = file.originalname.replace(/[^a-z0-9._-]/gi, '_');
        cb(null, `${Date.now()}-${safeName}`);
    },
});

const fileFilter = (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(Object.assign(new Error('Only JPEG, PNG, and WebP images are accepted'), { status: 400 }));
    }
};

const upload = multer({ storage, fileFilter, limits: { fileSize: MAX_FILE_SIZE_BYTES } });

/**
 * Build a publicly accessible URL for a stored filename.
 * @param {string} filename - The filename as saved on disk (e.g. "1709000000000-photo.jpg").
 * @returns {string} Full public URL suitable for the Meta Graph API.
 */
function buildPublicUrl(filename) {
    return `${env.PUBLIC_BASE_URL}/uploads/${filename}`;
}

module.exports = { upload, buildPublicUrl };
