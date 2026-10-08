const mysql = require('mysql2/promise');
require('dotenv').config();

// Create a connection pool to MySQL database
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'smart_parking_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Helper to test connection
const testConnection = async () => {
  try {
    const connection = await pool.getConnection();
    console.log('✅ Connected successfully to MySQL Database:', process.env.DB_NAME || 'smart_parking_db');
    connection.release();
  } catch (error) {
    console.error('❌ Database connection error:', error.message);
    console.error('👉 Make sure your MySQL server is running and the database exists.');
  }
};

module.exports = {
  pool,
  testConnection
};
