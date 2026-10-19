const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'smart_parking_db',

  ssl: process.env.DB_SSL === 'true'
    ? { rejectUnauthorized: true }
    : undefined,

  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

const testConnection = async () => {
  let connection;

  try {
    connection = await pool.getConnection();
    await connection.query('SELECT 1');

    console.log(
      '✅ Connected successfully to MySQL Database:',
      process.env.DB_NAME || 'smart_parking_db'
    );
  } catch (error) {
    console.error('❌ Database connection error:', error.message);
  } finally {
    if (connection) connection.release();
  }
};

module.exports = {
  pool,
  testConnection
};
