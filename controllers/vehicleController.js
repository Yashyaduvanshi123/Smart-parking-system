const { pool } = require('../config/db');

// @desc    Register a new vehicle
// @route   POST /api/vehicles
const registerVehicle = async (req, res) => {
  try {
    const { vehicle_number, vehicle_type, owner_name, owner_contact } = req.body;

    // Validation: Check required fields
    if (!vehicle_number || !owner_name || !owner_contact) {
      return res.status(400).json({
        success: false,
        message: 'Vehicle number, owner name, and owner contact are required.'
      });
    }

    const formattedNumber = vehicle_number.trim().toUpperCase();
    const cleanType = (vehicle_type || '').trim();
    if (!['Car', 'Bike'].includes(cleanType)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid vehicle type. Supported vehicle types are Car and Bike.'
      });
    }
    const type = cleanType;

    // Check if vehicle number already exists
    const [existing] = await pool.query(
      'SELECT id FROM vehicles WHERE vehicle_number = ?',
      [formattedNumber]
    );

    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Vehicle with number "${formattedNumber}" is already registered.`
      });
    }

    // Insert new vehicle record
    const [result] = await pool.query(
      'INSERT INTO vehicles (vehicle_number, vehicle_type, owner_name, owner_contact) VALUES (?, ?, ?, ?)',
      [formattedNumber, type, owner_name.trim(), owner_contact.trim()]
    );

    res.status(201).json({
      success: true,
      message: 'Vehicle registered successfully!',
      vehicle: {
        id: result.insertId,
        vehicle_number: formattedNumber,
        vehicle_type: type,
        owner_name: owner_name.trim(),
        owner_contact: owner_contact.trim()
      }
    });
  } catch (error) {
    console.error('Register Vehicle Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while registering vehicle.',
      error: error.message
    });
  }
};

// @desc    Get all vehicles
// @route   GET /api/vehicles
const getAllVehicles = async (req, res) => {
  try {
    const [vehicles] = await pool.query(
      'SELECT * FROM vehicles ORDER BY id DESC'
    );

    res.status(200).json({
      success: true,
      count: vehicles.length,
      vehicles
    });
  } catch (error) {
    console.error('Get All Vehicles Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching vehicles.',
      error: error.message
    });
  }
};

// @desc    Get vehicle by ID
// @route   GET /api/vehicles/:id
const getVehicleById = async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await pool.query(
      'SELECT * FROM vehicles WHERE id = ?',
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Vehicle not found.'
      });
    }

    res.status(200).json({
      success: true,
      vehicle: rows[0]
    });
  } catch (error) {
    console.error('Get Vehicle By ID Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching vehicle details.',
      error: error.message
    });
  }
};

module.exports = {
  registerVehicle,
  getAllVehicles,
  getVehicleById
};
