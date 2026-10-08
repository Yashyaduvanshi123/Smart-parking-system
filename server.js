const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const { testConnection } = require('./config/db');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Import Routes
const authRoutes = require('./routes/authRoutes');
const vehicleRoutes = require('./routes/vehicleRoutes');
const slotRoutes = require('./routes/slotRoutes');
const parkingRoutes = require('./routes/parkingRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const clientRoutes = require('./routes/clientRoutes');

// Serve static frontend files from 'public' directory
app.use(express.static(path.join(__dirname, 'public')));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/slots', slotRoutes);
app.use('/api/parking', parkingRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/client', clientRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Smart Parking System API is up and running!',
    timestamp: new Date().toISOString()
  });
});

// Dedicated Client Auth routes
app.get('/client/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'client-login.html'));
});

app.get('/client/register', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'client-register.html'));
});

app.get('/client/scan', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'client-scan.html'));
});

// Explicit Client UI route
app.get('/client', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'client.html'));
});

// Fallback to index.html for single page frontend navigation
app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Express server
app.listen(PORT, async () => {
  console.log(`🚀 Smart Parking System Server running on http://localhost:${PORT}`);
  // Test MySQL connection on startup
  await testConnection();
});
