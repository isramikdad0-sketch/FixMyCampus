const db = require('../config/db');

const ALLOWED_CATEGORIES = new Set([
    'Electrical',
    'Water',
    'Cleanliness',
    'Infrastructure',
    'Internet',
    'Safety',
    'Others'
]);

const ALLOWED_STATUSES = new Set([
    'Pending',
    'In Progress',
    'Resolved',
    'Spam',
    'Deleted'
]);

const ALLOWED_IMAGE_MIMES = new Set([
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp'
]);

exports.createComplaint = async (req, res) => {
    try {
        const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
        const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
        const category = typeof req.body.category === 'string' ? req.body.category.trim() : '';
        const location = typeof req.body.location === 'string' ? req.body.location.trim() : '';
        const userId = req.user.userId;

        if (!title || title.length > 100) {
            return res.status(400).json({ message: 'Title is required and must be 100 characters or fewer' });
        }
        if (!ALLOWED_CATEGORIES.has(category)) {
            return res.status(400).json({ message: 'Please select a valid category' });
        }
        if (!location || location.length > 100) {
            return res.status(400).json({ message: 'Location is required and must be 100 characters or fewer' });
        }
        if (!description || description.length > 5000) {
            return res.status(400).json({ message: 'Description is required and must be 5000 characters or fewer' });
        }

        let imageData = null;
        let imageMime = null;
        if (req.file) {
            if (!ALLOWED_IMAGE_MIMES.has(req.file.mimetype)) {
                return res.status(400).json({ message: 'Only JPEG, PNG, GIF, and WebP images are allowed' });
            }
            imageData = req.file.buffer;
            imageMime = req.file.mimetype;
        }

        const [result] = await db.execute(
            'INSERT INTO complaints (user_id, title, description, category, location, image_url, image_data, image_mime) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [userId, title, description, category, location, null, imageData, imageMime]
        );

        if (req.file && result.insertId) {
            const imageUrl = `/api/complaints/${result.insertId}/image`;
            await db.execute('UPDATE complaints SET image_url = ? WHERE id = ?', [imageUrl, result.insertId]);
        }

        res.status(201).json({
            message: 'Complaint submitted successfully',
            id: result.insertId
        });
    } catch (error) {
        console.error('Create complaint error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.getComplaintImage = async (req, res) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ message: 'Invalid complaint ID' });
        }

        const [rows] = await db.execute(
            'SELECT image_data, image_mime FROM complaints WHERE id = ?',
            [id]
        );

        if (rows.length === 0 || !rows[0].image_data) {
            return res.status(404).json({ message: 'Image not found' });
        }

        const mime = ALLOWED_IMAGE_MIMES.has(rows[0].image_mime)
            ? rows[0].image_mime
            : 'application/octet-stream';

        res.setHeader('Content-Type', mime);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.send(rows[0].image_data);
    } catch (error) {
        console.error('Get complaint image error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.getComplaints = async (req, res) => {
    try {
        const { role, userId } = req.user;
        const { status, category } = req.query;

        let query = `
            SELECT
                c.id, c.user_id, c.title, c.description, c.category, c.location,
                c.image_url, c.status, c.assigned_to, c.assigned_contact,
                c.resolved_at, c.created_at, u.username
            FROM complaints c
            JOIN users u ON c.user_id = u.id
        `;
        const params = [];
        const conditions = [];

        if (role === 'student') {
            conditions.push('c.user_id = ?');
            params.push(userId);
        }

        if (status && status !== 'all') {
            if (!ALLOWED_STATUSES.has(status)) {
                return res.status(400).json({ message: 'Invalid status filter' });
            }
            conditions.push('c.status = ?');
            params.push(status);
        }

        if (category) {
            if (!ALLOWED_CATEGORIES.has(category)) {
                return res.status(400).json({ message: 'Invalid category filter' });
            }
            conditions.push('c.category = ?');
            params.push(category);
        }

        if (conditions.length > 0) {
            query += ' WHERE ' + conditions.join(' AND ');
        }

        query += ' ORDER BY c.created_at DESC';

        const [complaints] = await db.execute(query, params);
        res.json(complaints);
    } catch (error) {
        console.error('Get complaints error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.updateStatus = async (req, res) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ message: 'Invalid complaint ID' });
        }

        const status = typeof req.body.status === 'string' ? req.body.status.trim() : '';
        if (!ALLOWED_STATUSES.has(status)) {
            return res.status(400).json({ message: 'Invalid status value' });
        }

        const hasAssignedTo = Object.prototype.hasOwnProperty.call(req.body, 'assigned_to');
        const hasAssignedContact = Object.prototype.hasOwnProperty.call(req.body, 'assigned_contact');

        const assignedTo = hasAssignedTo && typeof req.body.assigned_to === 'string'
            ? req.body.assigned_to.trim()
            : null;
        const assignedContact = hasAssignedContact && typeof req.body.assigned_contact === 'string'
            ? req.body.assigned_contact.trim()
            : null;

        if (assignedTo && assignedTo.length > 100) {
            return res.status(400).json({ message: 'Assigned person name must be 100 characters or fewer' });
        }
        if (assignedContact && assignedContact.length > 50) {
            return res.status(400).json({ message: 'Assigned contact must be 50 characters or fewer' });
        }

        let query = 'UPDATE complaints SET status = ?';
        const params = [status];

        if (hasAssignedTo) {
            query += ', assigned_to = ?';
            params.push(assignedTo || null);
        }

        if (hasAssignedContact) {
            query += ', assigned_contact = ?';
            params.push(assignedContact || null);
        }

        if (status === 'Resolved') {
            query += ', resolved_at = NOW()';
        } else if (status === 'Pending' || status === 'In Progress') {
            query += ', resolved_at = NULL';
        }

        query += ' WHERE id = ?';
        params.push(id);

        const [result] = await db.execute(query, params);
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Complaint not found' });
        }

        res.json({ message: 'Complaint updated' });
    } catch (error) {
        console.error('Update status error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.deleteComplaint = async (req, res) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ message: 'Invalid complaint ID' });
        }

        const { role, userId } = req.user;

        if (role === 'admin') {
            const [result] = await db.execute(
                'UPDATE complaints SET status = ? WHERE id = ?',
                ['Deleted', id]
            );
            if (result.affectedRows === 0) {
                return res.status(404).json({ message: 'Complaint not found' });
            }
            return res.json({ message: 'Complaint marked as deleted' });
        }

        if (role === 'student') {
            const [complaint] = await db.execute(
                'SELECT id, user_id, status FROM complaints WHERE id = ?',
                [id]
            );
            if (complaint.length === 0) {
                return res.status(404).json({ message: 'Complaint not found' });
            }

            if (complaint[0].user_id !== userId) {
                return res.status(403).json({ message: 'Not authorized' });
            }
            if (complaint[0].status !== 'Pending') {
                return res.status(400).json({ message: 'Cannot delete processed complaint' });
            }

            await db.execute('DELETE FROM complaints WHERE id = ?', [id]);
            return res.json({ message: 'Complaint deleted' });
        }

        return res.status(403).json({ message: 'Not authorized' });
    } catch (error) {
        console.error('Delete complaint error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.getPublicStats = async (req, res) => {
    try {
        const [counts] = await db.execute(`
            SELECT
                COUNT(*) as total,
                COALESCE(SUM(CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END), 0) as resolved,
                COALESCE(SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END), 0) as in_progress,
                COALESCE(SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END), 0) as pending,
                COALESCE(SUM(CASE WHEN status = 'Spam' THEN 1 ELSE 0 END), 0) as spam,
                COALESCE(SUM(CASE WHEN status = 'Deleted' THEN 1 ELSE 0 END), 0) as deleted
            FROM complaints
        `);

        const [recent] = await db.execute(`
            SELECT title, category, status, assigned_to, created_at
            FROM complaints
            WHERE status != 'Deleted'
            ORDER BY created_at DESC
            LIMIT 50
        `);

        res.json({ stats: counts[0], recent });
    } catch (error) {
        console.error('Get public stats error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};
