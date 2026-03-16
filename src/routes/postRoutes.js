/**
 * src/routes/postRoutes.js
 */

const { Router } = require('express');
const { upload } = require('../utils/fileUpload');
const { uploadPost } = require('../controllers/postController');

const router = Router();

// POST /api/posts/upload
// Accepts multipart/form-data: image (file) + org_id (text field)
router.post('/upload', upload.single('image'), uploadPost);

module.exports = router;
