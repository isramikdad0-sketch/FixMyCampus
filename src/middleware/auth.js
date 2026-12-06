const jwt = require('jsonwebtoken');

function isAuth(req, res, next) {
    if (!process.env.JWT_SECRET) {
        return res.status(500).json({ message: 'Server authentication is not configured' });
    }

    const authHeader = req.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'Not authenticated' });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
        return res.status(401).json({ message: 'Not authenticated' });
    }

    try {
        const decodedToken = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decodedToken;
        next();
    } catch (err) {
        return res.status(401).json({ message: 'Invalid or expired session' });
    }
}

function isAdmin(req, res, next) {
    if (!req.user || req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Admin access required' });
    }
    next();
}

isAuth.isAdmin = isAdmin;

module.exports = isAuth;
