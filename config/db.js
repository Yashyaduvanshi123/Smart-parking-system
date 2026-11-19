const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

// ---------------------------------------------------------------------------
// SSL / TLS helper – resolves the CA certificate for Aiven (or any provider
// whose CA is not in the default trust store).
//
// Priority:
//   1. DB_CA_CERT  env var  – the full PEM string (best for Render / CI)
//   2. DB_CA_PATH  env var  – absolute path to a PEM file
//   3. <projectRoot>/certs/ca.pem  – local fallback for development
//
// If none is found and DB_SSL is "true", we still connect with
// rejectUnauthorized: true (which will use the system trust store).
// ---------------------------------------------------------------------------
function getSSLConfig() {
  if (process.env.DB_SSL !== 'true') return undefined;

  let ca;

  // 1. PEM string supplied directly (Render "Environment Variable" approach)
  if (process.env.DB_CA_CERT) {
    ca = process.env.DB_CA_CERT;
    console.log('🔒 SSL: Using CA certificate from DB_CA_CERT env var');
  }

  // 2. Explicit file path
  if (!ca && process.env.DB_CA_PATH) {
    const certPath = process.env.DB_CA_PATH;
    if (fs.existsSync(certPath)) {
      ca = fs.readFileSync(certPath, 'utf-8');
      console.log(`🔒 SSL: Using CA certificate from DB_CA_PATH (${certPath})`);
    } else {
      console.warn(`⚠️  SSL: DB_CA_PATH set but file not found: ${certPath}`);
    }
  }

  // 3. Local fallback: certs/ca.pem next to project root
  if (!ca) {
    const localCert = path.join(__dirname, '..', 'certs', 'ca.pem');
    if (fs.existsSync(localCert)) {
      ca = fs.readFileSync(localCert, 'utf-8');
      console.log(`🔒 SSL: Using CA certificate from ${localCert}`);
    }
  }

  if (!ca) {
    console.warn(
      '⚠️  SSL: No CA certificate found. Connection will rely on the system trust store.\n' +
      '   Set DB_CA_CERT (PEM string) or DB_CA_PATH (file path) to provide one.'
    );
  }

  return {
    ca: ca || undefined,
    rejectUnauthorized: true
  };
}

// ---------------------------------------------------------------------------
// Connection pool
// ---------------------------------------------------------------------------
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'smart_parking_db',

  ssl: getSSLConfig(),

  // Always interpret and serialise datetime values in UTC.
  // Without this, mysql2 uses the Node.js process local timezone when
  // converting between JS Date objects and MySQL datetime strings, which
  // causes a ±5:30 offset on IST development machines (Aiven DB is UTC).
  timezone: '+00:00',

  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// ---------------------------------------------------------------------------
// Startup connection test
// ---------------------------------------------------------------------------
const testConnection = async () => {
  let connection;

  try {
    connection = await pool.getConnection();
    await connection.query('SELECT 1');

    const sslEnabled = process.env.DB_SSL === 'true';
    console.log(
      '✅ Connected successfully to MySQL Database:',
      process.env.DB_NAME || 'smart_parking_db',
      `| Host: ${process.env.DB_HOST || 'localhost'}`,
      `| Port: ${process.env.DB_PORT || 3306}`,
      `| SSL: ${sslEnabled ? 'enabled (rejectUnauthorized: true)' : 'disabled'}`
    );
  } catch (error) {
    console.error('❌ Database connection error:', error.message);
    console.error('   Hint: If you see "self-signed certificate", ensure DB_CA_CERT or DB_CA_PATH is set.');
  } finally {
    if (connection) connection.release();
  }
};

module.exports = {
  pool,
  testConnection
};
