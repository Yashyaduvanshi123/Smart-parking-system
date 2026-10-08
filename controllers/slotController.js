const { pool } = require('../config/db');

// @desc    Create a new parking slot
// @route   POST /api/slots
const createSlot = async (req, res) => {
  try {
    const { slot_number, slot_type } = req.body;

    if (!slot_number) {
      return res.status(400).json({
        success: false,
        message: 'Slot number is required.'
      });
    }

    const formattedSlotNumber = slot_number.trim().toUpperCase();
    const type = slot_type || 'Four Wheeler';

    // Check if slot number already exists
    const [existing] = await pool.query(
      'SELECT id FROM parking_slots WHERE slot_number = ?',
      [formattedSlotNumber]
    );

    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Parking slot "${formattedSlotNumber}" already exists.`
      });
    }

    // Insert new slot
    const [result] = await pool.query(
      'INSERT INTO parking_slots (slot_number, slot_type, status) VALUES (?, ?, ?)',
      [formattedSlotNumber, type, 'AVAILABLE']
    );

    res.status(201).json({
      success: true,
      message: 'Parking slot created successfully!',
      slot: {
        id: result.insertId,
        slot_number: formattedSlotNumber,
        slot_type: type,
        status: 'AVAILABLE'
      }
    });
  } catch (error) {
    console.error('Create Slot Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while creating parking slot.',
      error: error.message
    });
  }
};

// @desc    Get all parking slots (with active reservation/parking client details)
// @route   GET /api/slots
const getAllSlots = async (req, res) => {
  try {
    const [slots] = await pool.query(
      `SELECT ps.id, ps.slot_number, ps.slot_type, ps.status, ps.created_at,
              pr.id AS active_record_id, pr.reservation_time, pr.entry_time, pr.qr_code, pr.status AS record_status,
              v.id AS vehicle_id, v.vehicle_number, v.vehicle_type,
              COALESCE(u.name, v.owner_name) AS client_name,
              COALESCE(u.email, 'N/A') AS client_email,
              v.owner_contact
       FROM parking_slots ps
       LEFT JOIN parking_records pr ON ps.id = pr.slot_id AND pr.status IN ('RESERVED', 'PARKED')
       LEFT JOIN vehicles v ON pr.vehicle_id = v.id
       LEFT JOIN users u ON v.user_id = u.id
       ORDER BY ps.slot_number ASC`
    );

    res.status(200).json({
      success: true,
      count: slots.length,
      slots
    });
  } catch (error) {
    console.error('Get All Slots Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching parking slots.',
      error: error.message
    });
  }
};

module.exports = {
  createSlot,
  getAllSlots
};
