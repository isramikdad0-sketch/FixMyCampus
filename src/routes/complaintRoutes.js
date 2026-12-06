const express = require('express');
const router = express.Router();
const complaintController = require('../controllers/complaintController');
const isAuth = require('../middleware/auth');
const multer = require('multer');

const ALLOWED_MIME_TYPES = new Set([
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp'
]);

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 3 * 1024 * 1024 // 3 MB max (safe under Vercel 4.5 MB payload limit)
    },
    fileFilter: (req, file, cb) => {
        if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
            const err = new Error('Only JPEG, PNG, GIF, and WebP images are allowed');
            err.status = 400;
            return cb(err);
        }
        cb(null, true);
    }
});

function handleImageUpload(req, res, next) {
    upload.single('image')(req, res, (err) => {
        if (err) {
            if (err.code === 'LIMIT_FILE_SIZE') {
                return res.status(400).json({ message: 'Image size must be 3 MB or less' });
            }
            return res.status(err.status || 400).json({ message: err.message || 'Invalid image upload' });
        }
        next();
    });
}

router.get('/public/stats', complaintController.getPublicStats);
router.get('/:id/image', complaintController.getComplaintImage);
router.post('/', isAuth, handleImageUpload, complaintController.createComplaint);
router.get('/', isAuth, complaintController.getComplaints);
router.patch('/:id/status', isAuth, isAuth.isAdmin, complaintController.updateStatus);
router.delete('/:id', isAuth, complaintController.deleteComplaint);

module.exports = router;
