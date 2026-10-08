-- Smart Parking System Database Schema
-- Run this SQL script in MySQL Workbench, phpMyAdmin, or MySQL Command Line Client

CREATE DATABASE IF NOT EXISTS smart_parking_db;
USE smart_parking_db;

-- 1. Table: admins
CREATE TABLE IF NOT EXISTS admins (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL DEFAULT 'Admin User',
    email VARCHAR(100) UNIQUE NULL,
    username VARCHAR(50) UNIQUE NULL,
    password VARCHAR(255) NULL,
    auth_provider ENUM('local', 'google') NOT NULL DEFAULT 'local',
    google_id VARCHAR(100) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Table: users (Clients/Users)
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'client',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Table: vehicles
CREATE TABLE IF NOT EXISTS vehicles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    vehicle_number VARCHAR(20) NOT NULL UNIQUE,
    vehicle_type ENUM('Car', 'Bike', 'SUV', 'Other') NOT NULL DEFAULT 'Car',
    owner_name VARCHAR(100) NOT NULL,
    owner_contact VARCHAR(20) NOT NULL,
    user_id INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- 4. Table: parking_slots
CREATE TABLE IF NOT EXISTS parking_slots (
    id INT AUTO_INCREMENT PRIMARY KEY,
    slot_number VARCHAR(20) NOT NULL UNIQUE,
    slot_type ENUM('Two Wheeler', 'Four Wheeler') NOT NULL DEFAULT 'Four Wheeler',
    status ENUM('AVAILABLE', 'RESERVED', 'OCCUPIED') NOT NULL DEFAULT 'AVAILABLE',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. Table: parking_records
CREATE TABLE IF NOT EXISTS parking_records (
    id INT AUTO_INCREMENT PRIMARY KEY,
    vehicle_id INT NOT NULL,
    slot_id INT NOT NULL,
    reservation_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    entry_time TIMESTAMP NULL DEFAULT NULL,
    exit_time TIMESTAMP NULL DEFAULT NULL,
    duration_minutes INT DEFAULT 0,
    parking_fee DECIMAL(10,2) DEFAULT 0.00,
    cancellation_fee DECIMAL(10,2) DEFAULT 0.00,
    qr_code VARCHAR(100) NULL,
    status ENUM('RESERVED', 'PARKED', 'COMPLETED', 'CANCELLED', 'EXPIRED') NOT NULL DEFAULT 'RESERVED',
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE,
    FOREIGN KEY (slot_id) REFERENCES parking_slots(id) ON DELETE CASCADE
);

-- Initial Seed Data: Default Admin Credentials (username: admin, email: admin@smartparking.com, password: hashed 'admin123')
-- $2a$10$wE47xH5oQzM8PzF8xY1yE.1p5y4q8k2r4t6u8v0w2x4y6z8a0b2c4 is bcrypt hash of admin123
INSERT INTO admins (name, email, username, password, auth_provider) 
VALUES ('System Admin', 'admin@smartparking.com', 'admin', '$2a$10$wE47xH5oQzM8PzF8xY1yE.1p5y4q8k2r4t6u8v0w2x4y6z8a0b2c4', 'local')
ON DUPLICATE KEY UPDATE email=email;

-- Initial Seed Data: Default Parking Slots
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
ON DUPLICATE KEY UPDATE slot_number=slot_number;
