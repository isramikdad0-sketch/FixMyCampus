const mysql = require('mysql2');
const dotenv = require('dotenv');

dotenv.config();

const useSsl = process.env.DB_SSL === 'true' || process.env.DB_SSL === '1';

const poolConfig = {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'fix_my_campus',
    waitForConnections: true,
    connectionLimit: process.env.VERCEL ? 5 : 10,
    queueLimit: 0,
    enableKeepAlive: true
};

if (useSsl) {
    poolConfig.ssl = {
        minVersion: 'TLSv1.2',
        rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false'
    };
}

const pool = mysql.createPool(poolConfig);
const db = pool.promise();

let initPromise = null;

/**
 * Ensures required tables and image-storage columns exist (safe/idempotent for cold starts).
 */
async function ensureDbInitialized() {
    if (!initPromise) {
        initPromise = (async () => {
            await db.execute(`
                CREATE TABLE IF NOT EXISTS users (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    username VARCHAR(50) NOT NULL UNIQUE,
                    email VARCHAR(100) NOT NULL UNIQUE,
                    password VARCHAR(255) NOT NULL,
                    role ENUM('student', 'admin') DEFAULT 'student',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            `);

            await db.execute(`
                CREATE TABLE IF NOT EXISTS complaints (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    user_id INT,
                    title VARCHAR(100) NOT NULL,
                    description TEXT NOT NULL,
                    category ENUM('Electrical', 'Water', 'Cleanliness', 'Infrastructure', 'Internet', 'Safety', 'Others') NOT NULL,
                    location VARCHAR(100) NOT NULL,
                    image_url VARCHAR(255),
                    image_data LONGBLOB,
                    image_mime VARCHAR(100),
                    status ENUM('Pending', 'In Progress', 'Resolved', 'Spam', 'Deleted') DEFAULT 'Pending',
                    assigned_to VARCHAR(100),
                    assigned_contact VARCHAR(50),
                    resolved_at TIMESTAMP NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                )
            `);

            // Ensure image_data and image_mime columns exist on pre-existing databases
            const [cols] = await db.execute(
                `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints'`
            );
            const colNames = new Set(cols.map(c => c.COLUMN_NAME));
            if (!colNames.has('image_data')) {
                await db.execute('ALTER TABLE complaints ADD COLUMN image_data LONGBLOB NULL');
            }
            if (!colNames.has('image_mime')) {
                await db.execute('ALTER TABLE complaints ADD COLUMN image_mime VARCHAR(100) NULL');
            }
        })().catch((err) => {
            initPromise = null;
            throw err;
        });
    }
    return initPromise;
}

db.ensureDbInitialized = ensureDbInitialized;

module.exports = db;
