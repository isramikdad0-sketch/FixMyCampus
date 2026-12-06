const db = require('../config/db');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_ROUNDS = 10;

function getAdminSecret() {
    if (process.env.ADMIN_SECRET) {
        const cleaned = process.env.ADMIN_SECRET.trim().replace(/^['"]|['"]$/g, '').trim();
        return cleaned || null;
    }
    // In local development, preserve the existing default; in production require explicit env config
    if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
        return null;
    }
    return 'CAMPUS_ADMIN_2024';
}

function isBcryptHash(hash) {
    return typeof hash === 'string' && /^\$2[aby]\$\d{2}\$/.test(hash);
}

async function verifyAndUpgradePassword(plainPassword, storedPassword, userId) {
    if (isBcryptHash(storedPassword)) {
        return bcrypt.compare(plainPassword, storedPassword);
    }
    // Legacy plaintext password compatibility: upgrade to bcrypt on successful match
    if (plainPassword === storedPassword) {
        const hashed = await bcrypt.hash(plainPassword, BCRYPT_ROUNDS);
        await db.execute('UPDATE users SET password = ? WHERE id = ?', [hashed, userId]);
        return true;
    }
    return false;
}

exports.register = async (req, res) => {
    try {
        const rawUsername = typeof req.body.username === 'string' ? req.body.username.trim() : '';
        const rawEmail = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        const password = typeof req.body.password === 'string' ? req.body.password : '';
        const role = req.body.role;
        const adminCode = typeof req.body.adminCode === 'string' ? req.body.adminCode.trim() : '';

        if (!rawUsername || rawUsername.length < 2 || rawUsername.length > 50) {
            return res.status(400).json({ message: 'Full name must be between 2 and 50 characters' });
        }
        if (!rawEmail || !EMAIL_REGEX.test(rawEmail) || rawEmail.length > 100) {
            return res.status(400).json({ message: 'Please provide a valid email address' });
        }
        if (!password || password.length < 6 || password.length > 128) {
            return res.status(400).json({ message: 'Password must be between 6 and 128 characters' });
        }

        // Check if email or username already exists
        const [existingEmail] = await db.execute('SELECT id FROM users WHERE email = ?', [rawEmail]);
        if (existingEmail.length > 0) {
            return res.status(409).json({ message: 'An account with this email already exists' });
        }

        const [existingUsername] = await db.execute('SELECT id FROM users WHERE username = ?', [rawUsername]);
        if (existingUsername.length > 0) {
            return res.status(409).json({ message: 'This username is already taken' });
        }

        // Validate admin secret when registering as admin
        if (role === 'admin') {
            const adminSecret = getAdminSecret();
            if (!adminSecret) {
                return res.status(403).json({ message: 'Admin registration is not enabled on this server' });
            }
            if (adminCode !== adminSecret) {
                return res.status(403).json({ message: 'Invalid Admin Secret Code' });
            }
        }

        const userRole = role === 'admin' ? 'admin' : 'student';
        const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);

        await db.execute(
            'INSERT INTO users (username, email, password, role) VALUES (?, ?, ?, ?)',
            [rawUsername, rawEmail, hashedPassword, userRole]
        );

        res.status(201).json({ message: 'User registered successfully' });
    } catch (error) {
        if (error && error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Email or username already exists' });
        }
        console.error('Register error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.login = async (req, res) => {
    try {
        if (!process.env.JWT_SECRET) {
            return res.status(500).json({ message: 'Server authentication is not configured' });
        }

        const rawEmail = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        const password = typeof req.body.password === 'string' ? req.body.password : '';

        if (!rawEmail || !password) {
            return res.status(400).json({ message: 'Email and password are required' });
        }

        const [users] = await db.execute(
            'SELECT id, username, email, password, role FROM users WHERE email = ?',
            [rawEmail]
        );
        if (users.length === 0) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        const user = users[0];
        const isMatch = await verifyAndUpgradePassword(password, user.password, user.id);
        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        const token = jwt.sign(
            { userId: user.id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '2h' }
        );

        res.json({ token, userId: user.id, username: user.username, role: user.role });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.resetPassword = async (req, res) => {
    try {
        const rawEmail = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        const currentPassword = typeof req.body.currentPassword === 'string' ? req.body.currentPassword : '';
        const adminCode = typeof req.body.adminCode === 'string' ? req.body.adminCode.trim() : '';
        const newPassword = typeof req.body.newPassword === 'string' ? req.body.newPassword : '';

        if (!rawEmail || !EMAIL_REGEX.test(rawEmail)) {
            return res.status(400).json({ message: 'Please provide a valid email address' });
        }
        if (!newPassword || newPassword.length < 6 || newPassword.length > 128) {
            return res.status(400).json({ message: 'New password must be between 6 and 128 characters' });
        }
        if (!currentPassword && !adminCode) {
            return res.status(400).json({ message: 'Current password or Admin recovery code is required' });
        }

        const [users] = await db.execute(
            'SELECT id, password FROM users WHERE email = ?',
            [rawEmail]
        );
        if (users.length === 0) {
            return res.status(404).json({ message: 'User not found' });
        }

        const user = users[0];
        let authorized = false;

        if (adminCode) {
            const adminSecret = getAdminSecret();
            if (adminSecret && adminCode === adminSecret) {
                authorized = true;
            } else {
                return res.status(403).json({ message: 'Invalid Admin recovery code' });
            }
        } else if (currentPassword) {
            authorized = await verifyAndUpgradePassword(currentPassword, user.password, user.id);
            if (!authorized) {
                return res.status(401).json({ message: 'Current password is incorrect' });
            }
        }

        if (!authorized) {
            return res.status(403).json({ message: 'Not authorized to reset password' });
        }

        const hashedPassword = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
        await db.execute('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, user.id]);
        res.json({ message: 'Password reset successfully' });
    } catch (error) {
        console.error('Reset password error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};
