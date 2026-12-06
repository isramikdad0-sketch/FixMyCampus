const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

dotenv.config();

const db = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const complaintRoutes = require('./routes/complaintRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json({ limit: '1mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '1mb' }));

// Static assets (for local development; on Vercel, public/ is served via CDN or fallback)
app.use(express.static(path.join(__dirname, '../public')));
const uploadsDir = path.join(__dirname, '../uploads');
if (fs.existsSync(uploadsDir)) {
    app.use('/uploads', express.static(uploadsDir));
}

// Health check endpoint (does not expose secrets)
app.get('/api/health', async (req, res) => {
    try {
        await db.ensureDbInitialized();
        await db.execute('SELECT 1');
        res.json({ status: 'ok', database: 'connected' });
    } catch (err) {
        console.error('Health check DB error:', err.message);
        res.status(503).json({ status: 'error', database: 'unavailable' });
    }
});

// Ensure DB schema is initialized before API routes
app.use('/api', async (req, res, next) => {
    try {
        await db.ensureDbInitialized();
        next();
    } catch (err) {
        console.error('Database initialization error:', err.message);
        res.status(500).json({ message: 'Database connection error' });
    }
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/complaints', complaintRoutes);

// API 404 handler
app.use('/api', (req, res) => {
    res.status(404).json({ message: 'API route not found' });
});

// Main Application Route
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Global error handler (handles malformed JSON, Multer errors, etc.)
app.use((err, req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
        return res.status(400).json({ message: 'Invalid JSON request body' });
    }
    console.error('Unhandled server error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Server error' });
});

if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Server is running on http://localhost:${PORT}`);
    });
}

module.exports = app;
