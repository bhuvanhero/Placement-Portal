const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'placementpro',
  port: parseInt(process.env.DB_PORT) || 3306,
  waitForConnections: true,
  connectionLimit: 20,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
  timezone: '+05:30'
});

// Test connection
pool.getConnection().then(conn => {
  console.log('✅ MySQL Connected to placementpro database');
  conn.release();
}).catch(err => {
  console.error('❌ MySQL Connection Failed:', err.message);
});

module.exports = pool;
