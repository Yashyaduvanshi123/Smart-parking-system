const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const setupDatabase = async () => {
  console.log('🔄 Initializing Smart Parking MySQL Database & Authentication Schema...');
  
  try {
    const connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      multipleStatements: true
    });

    const dbName = process.env.DB_NAME || 'smart_parking_db';

    // 1. Ensure database exists
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``);
    await connection.query(`USE \`${dbName}\``);

    // 2. Ensure admins table exists with core columns
    await connection.query(`
      CREATE TABLE IF NOT EXISTS admins (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(50) NULL UNIQUE,
        password VARCHAR(255) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 3. Safe Column Migration Checks for existing admins table
    const [columns] = await connection.query(`SHOW COLUMNS FROM admins`);
    const colNames = columns.map(c => c.Field);

    if (!colNames.includes('name')) {
      await connection.query(`ALTER TABLE admins ADD COLUMN name VARCHAR(100) NOT NULL DEFAULT 'Admin User'`);
    }
    if (!colNames.includes('email')) {
      await connection.query(`ALTER TABLE admins ADD COLUMN email VARCHAR(100) UNIQUE NULL`);
    }
    if (!colNames.includes('auth_provider')) {
      await connection.query(`ALTER TABLE admins ADD COLUMN auth_provider ENUM('local', 'google') NOT NULL DEFAULT 'local'`);
    }
    if (!colNames.includes('google_id')) {
      await connection.query(`ALTER TABLE admins ADD COLUMN google_id VARCHAR(100) NULL`);
    }

    // Allow username and password columns to be NULL for Google-authenticated admins
    await connection.query(`ALTER TABLE admins MODIFY COLUMN username VARCHAR(50) NULL DEFAULT NULL`);
    await connection.query(`ALTER TABLE admins MODIFY COLUMN password VARCHAR(255) NULL DEFAULT NULL`);

    // 4. Create users table for client accounts
    await connection.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(100) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(20) NOT NULL DEFAULT 'client',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 5. Create other tables
    await connection.query(`
      CREATE TABLE IF NOT EXISTS vehicles (
        id INT AUTO_INCREMENT PRIMARY KEY,
        vehicle_number VARCHAR(20) NOT NULL UNIQUE,
        vehicle_type ENUM('Car', 'Bike', 'SUV', 'Other') NOT NULL DEFAULT 'Car',
        owner_name VARCHAR(100) NOT NULL,
        owner_contact VARCHAR(20) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS parking_slots (
        id INT AUTO_INCREMENT PRIMARY KEY,
        slot_number VARCHAR(20) NOT NULL UNIQUE,
        slot_type ENUM('Two Wheeler', 'Four Wheeler') NOT NULL DEFAULT 'Four Wheeler',
        status ENUM('AVAILABLE', 'RESERVED', 'OCCUPIED') NOT NULL DEFAULT 'AVAILABLE',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS parking_records (
        id INT AUTO_INCREMENT PRIMARY KEY,
        vehicle_id INT NOT NULL,
        slot_id INT NOT NULL,
        entry_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        exit_time TIMESTAMP NULL DEFAULT NULL,
        duration_minutes INT DEFAULT 0,
        parking_fee DECIMAL(10,2) DEFAULT 0.00,
        cancellation_fee DECIMAL(10,2) DEFAULT 0.00,
        reservation_time TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
        qr_code VARCHAR(100) NULL,
        status ENUM('RESERVED', 'PARKED', 'COMPLETED', 'CANCELLED', 'EXPIRED') NOT NULL DEFAULT 'RESERVED',
        FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE,
        FOREIGN KEY (slot_id) REFERENCES parking_slots(id) ON DELETE CASCADE
      );
    `);

    // Safe ENUM and Column Migration Checks
    await connection.query(`ALTER TABLE parking_slots MODIFY COLUMN status ENUM('AVAILABLE', 'RESERVED', 'OCCUPIED') NOT NULL DEFAULT 'AVAILABLE'`);
    await connection.query(`ALTER TABLE parking_records MODIFY COLUMN status ENUM('RESERVED', 'PARKED', 'COMPLETED', 'CANCELLED', 'EXPIRED') NOT NULL DEFAULT 'RESERVED'`);

    const [recCols] = await connection.query(`SHOW COLUMNS FROM parking_records`);
    const recColNames = recCols.map(c => c.Field);

    if (!recColNames.includes('cancellation_fee')) {
      await connection.query(`ALTER TABLE parking_records ADD COLUMN cancellation_fee DECIMAL(10,2) DEFAULT 0.00 AFTER parking_fee`);
    }
    if (!recColNames.includes('reservation_time')) {
      await connection.query(`ALTER TABLE parking_records ADD COLUMN reservation_time TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP AFTER entry_time`);
    }
    if (!recColNames.includes('qr_code')) {
      await connection.query(`ALTER TABLE parking_records ADD COLUMN qr_code VARCHAR(100) NULL AFTER reservation_time`);
    }

    // Safe migration: Add user_id column to vehicles table if missing
    const [vehColumns] = await connection.query(`SHOW COLUMNS FROM vehicles`);
    const vehColNames = vehColumns.map(c => c.Field);
    if (!vehColNames.includes('user_id')) {
      await connection.query(`ALTER TABLE vehicles ADD COLUMN user_id INT NULL AFTER owner_contact`);
    }

    // 5. Seed default admin if missing
    const defaultHash = await bcrypt.hash('admin123', 10);
    await connection.query(
      `INSERT INTO admins (name, email, username, password, auth_provider) 
       VALUES ('System Admin', 'admin@smartparking.com', 'admin', ?, 'local')
       ON DUPLICATE KEY UPDATE 
       email = COALESCE(email, 'admin@smartparking.com'),
       name = IF(name IS NULL OR name='Admin User', 'System Admin', name)`,
      [defaultHash]
    );

    // Seed slots if empty
    await connection.query(`
      INSERT INTO parking_slots (slot_number, slot_type, status) VALUES
      ('A-101', 'Four Wheeler', 'AVAILABLE'),
      ('A-102', 'Four Wheeler', 'AVAILABLE'),
      ('A-103', 'Four Wheeler', 'AVAILABLE'),
      ('A-104', 'Four Wheeler', 'AVAILABLE'),
      ('A-105', 'Four Wheeler', 'AVAILABLE'),
      ('B-201', 'Two Wheeler', 'AVAILABLE'),
      ('B-202', 'Two Wheeler', 'AVAILABLE'),
      ('B-203', 'Two Wheeler', 'AVAILABLE'),
      ('B-204', 'Two Wheeler', 'AVAILABLE'),
      ('B-205', 'Two Wheeler', 'AVAILABLE')
      ON DUPLICATE KEY UPDATE slot_number=slot_number
    `);

    console.log('✅ Database schema and authentication columns initialized successfully!');
    await connection.end();
  } catch (error) {
    console.error('❌ Failed to initialize database:', error.message);
  }
};

setupDatabase();
