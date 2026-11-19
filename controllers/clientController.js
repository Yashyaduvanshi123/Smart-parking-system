const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { JWT_SECRET } = require('../middleware/clientAuthMiddleware');

// Configuration
const CANCELLATION_FEE = 20.00; // ₹20 Cancellation / No-Show Fee
const RESERVATION_EXPIRY_MINUTES = 15; // 15 Minutes allowed reservation window

const generateClientToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      name: user.name,
      email: user.email,
      role: 'client'
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
};

// Helper: Auto-expire reservations past the allowed timeout window
const autoExpireReservations = async () => {
  try {
    const [expired] = await pool.query(
      `SELECT pr.id, pr.slot_id 
       FROM parking_records pr
       WHERE pr.status = 'RESERVED' 
         AND TIMESTAMPDIFF(MINUTE, pr.reservation_time, NOW()) >= ?`,
      [RESERVATION_EXPIRY_MINUTES]
    );

    for (const record of expired) {
      // Set record to EXPIRED with no-show fee
      await pool.query(
        `UPDATE parking_records 
         SET status = 'EXPIRED', cancellation_fee = ? 
         WHERE id = ?`,
        [CANCELLATION_FEE, record.id]
      );

      // Set slot back to AVAILABLE
      await pool.query(
        `UPDATE parking_slots SET status = 'AVAILABLE' WHERE id = ?`,
        [record.slot_id]
      );
    }
  } catch (err) {
    console.error('Auto Expire Error:', err);
  }
};

// @desc    Register New Client Account
// @route   POST /api/client/auth/register
const registerClient = async (req, res) => {
  try {
    const { name, email, password, confirmPassword } = req.body;

    if (!name || !email || !password || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Full Name, Email, Password, and Confirm Password are required.'
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address.'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.'
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Passwords do not match.'
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();

    const [existing] = await pool.query(
      'SELECT id FROM users WHERE email = ?',
      [cleanEmail]
    );

    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: `An account with email "${cleanEmail}" already exists. Please log in.`
      });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const [result] = await pool.query(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
      [cleanName, cleanEmail, passwordHash, 'client']
    );

    const newUser = {
      id: result.insertId,
      name: cleanName,
      email: cleanEmail,
      role: 'client'
    };

    const token = generateClientToken(newUser);

    res.status(201).json({
      success: true,
      message: 'Client account registered successfully!',
      user: newUser,
      token
    });
  } catch (error) {
    console.error('Register Client Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during client registration.',
      error: error.message
    });
  }
};

// @desc    Client Login
// @route   POST /api/client/auth/login
const loginClient = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide both email and password.'
      });
    }

    const cleanEmail = email.trim().toLowerCase();

    const [rows] = await pool.query(
      'SELECT * FROM users WHERE email = ?',
      [cleanEmail]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials. User account not found.'
      });
    }

    const user = rows[0];

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const userInfo = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: 'client'
    };

    const token = generateClientToken(userInfo);

    res.status(200).json({
      success: true,
      message: 'Client login successful!',
      user: userInfo,
      token
    });
  } catch (error) {
    console.error('Client Login Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during client authentication.',
      error: error.message
    });
  }
};

// @desc    Get Current Client Profile & Activity Summary
// @route   GET /api/client/auth/me
const getClientProfile = async (req, res) => {
  try {
    await autoExpireReservations();

    const [rows] = await pool.query(
      'SELECT id, name, email, role, created_at FROM users WHERE id = ?',
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Client user profile not found.'
      });
    }

    const user = rows[0];

    // Retrieve phone from users table or user's registered vehicles
    let phone = 'N/A';
    if (user.phone) {
      phone = user.phone;
    } else {
      const [vRows] = await pool.query(
        'SELECT owner_contact FROM vehicles WHERE user_id = ? AND owner_contact IS NOT NULL AND owner_contact != "N/A" ORDER BY id DESC LIMIT 1',
        [req.user.id]
      );
      if (vRows.length > 0 && vRows[0].owner_contact) {
        phone = vRows[0].owner_contact;
      }
    }
    user.phone = phone;

    const [[{ vehicleCount }]] = await pool.query(
      'SELECT COUNT(*) AS vehicleCount FROM vehicles WHERE user_id = ?',
      [req.user.id]
    );

    const [[{ activeCount }]] = await pool.query(
      `SELECT COUNT(*) AS activeCount 
       FROM parking_records pr 
       JOIN vehicles v ON pr.vehicle_id = v.id 
       WHERE v.user_id = ? AND pr.status IN ('RESERVED', 'PARKED')`,
      [req.user.id]
    );

    const [[{ historyCount }]] = await pool.query(
      `SELECT COUNT(*) AS historyCount 
       FROM parking_records pr 
       JOIN vehicles v ON pr.vehicle_id = v.id 
       WHERE v.user_id = ?`,
      [req.user.id]
    );

    res.status(200).json({
      success: true,
      user,
      stats: {
        total_vehicles: vehicleCount || 0,
        active_parkings: activeCount || 0,
        total_parkings: historyCount || 0
      }
    });
  } catch (error) {
    console.error('Get Client Profile Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error retrieving profile.'
    });
  }
};

// @desc    Get Public Parking Slots & Live Availability
// @route   GET /api/client/slots
const getPublicSlots = async (req, res) => {
  try {
    await autoExpireReservations();

    const [slots] = await pool.query(
      'SELECT id, slot_number, slot_type, status FROM parking_slots ORDER BY slot_number ASC'
    );

    const available_slots = slots.filter(s => s.status === 'AVAILABLE').length;
    const reserved_slots = slots.filter(s => s.status === 'RESERVED').length;
    const occupied_slots = slots.filter(s => s.status === 'OCCUPIED').length;

    res.status(200).json({
      success: true,
      count: slots.length,
      stats: {
        total_slots: slots.length,
        available_slots,
        reserved_slots,
        occupied_slots
      },
      slots,
      config: {
        cancellation_fee: CANCELLATION_FEE,
        reservation_expiry_minutes: RESERVATION_EXPIRY_MINUTES
      }
    });
  } catch (error) {
    console.error('Get Public Slots Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching parking slots.',
      error: error.message
    });
  }
};

// @desc    Get Client's Registered Vehicles
// @route   GET /api/client/vehicles
const getClientVehicles = async (req, res) => {
  try {
    const [vehicles] = await pool.query(
      'SELECT * FROM vehicles WHERE user_id = ? ORDER BY id DESC',
      [req.user.id]
    );

    res.status(200).json({
      success: true,
      count: vehicles.length,
      vehicles
    });
  } catch (error) {
    console.error('Get Client Vehicles Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching registered vehicles.',
      error: error.message
    });
  }
};

// @desc    Add a New Vehicle for Logged-In Client
// @route   POST /api/client/vehicles
const addClientVehicle = async (req, res) => {
  try {
    const { vehicle_number, vehicle_type, owner_contact } = req.body;

    if (!vehicle_number) {
      return res.status(400).json({
        success: false,
        message: 'Vehicle number is required.'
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
    const contact = (owner_contact || '').trim() || 'N/A';
    const ownerName = req.user.name || 'Client User';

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

    const [result] = await pool.query(
      'INSERT INTO vehicles (vehicle_number, vehicle_type, owner_name, owner_contact, user_id) VALUES (?, ?, ?, ?, ?)',
      [formattedNumber, type, ownerName, contact, req.user.id]
    );

    res.status(201).json({
      success: true,
      message: `Vehicle "${formattedNumber}" registered successfully!`,
      vehicle: {
        id: result.insertId,
        vehicle_number: formattedNumber,
        vehicle_type: type,
        owner_name: ownerName,
        owner_contact: contact,
        user_id: req.user.id
      }
    });
  } catch (error) {
    console.error('Add Client Vehicle Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while adding vehicle.',
      error: error.message
    });
  }
};

// @desc    Delete a Registered Vehicle
// @route   DELETE /api/client/vehicles/:id
const deleteClientVehicle = async (req, res) => {
  try {
    const { id } = req.params;

    const [vehicles] = await pool.query(
      'SELECT * FROM vehicles WHERE id = ? AND user_id = ?',
      [id, req.user.id]
    );

    if (vehicles.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Vehicle not found or you do not have permission to delete it.'
      });
    }

    const [active] = await pool.query(
      `SELECT id FROM parking_records WHERE vehicle_id = ? AND status IN ('RESERVED', 'PARKED')`,
      [id]
    );

    if (active.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete a vehicle with an active reservation or parking session.'
      });
    }

    // Check if vehicle has historical parking records; if so, preserve history by disassociating
    const [history] = await pool.query(
      `SELECT id FROM parking_records WHERE vehicle_id = ? LIMIT 1`,
      [id]
    );

    if (history.length > 0) {
      await pool.query('UPDATE vehicles SET user_id = NULL WHERE id = ?', [id]);
    } else {
      await pool.query('DELETE FROM vehicles WHERE id = ?', [id]);
    }

    res.status(200).json({
      success: true,
      message: 'Vehicle removed successfully.'
    });
  } catch (error) {
    console.error('Delete Vehicle Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while deleting vehicle.',
      error: error.message
    });
  }
};

// @desc    Client Reserve Parking Slot (Does NOT start timer immediately!)
// @route   POST /api/client/parking/reserve
const clientVehicleReserve = async (req, res) => {
  let connection;
  try {
    await autoExpireReservations();

    const { vehicle_id, slot_id } = req.body;

    if (!vehicle_id || !slot_id) {
      return res.status(400).json({
        success: false,
        message: 'Please select a vehicle and a parking slot.'
      });
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    // Lock and validate the vehicle ownership row using FOR UPDATE
    const [vehicles] = await connection.query(
      'SELECT * FROM vehicles WHERE id = ? AND user_id = ? FOR UPDATE',
      [vehicle_id, req.user.id]
    );

    if (vehicles.length === 0) {
      await connection.rollback();
      return res.status(403).json({
        success: false,
        message: 'Selected vehicle is not registered under your account.'
      });
    }

    // Check existing RESERVED and PARKED records with the transaction connection using FOR UPDATE
    const [activeParked] = await connection.query(
      `SELECT id FROM parking_records WHERE vehicle_id = ? AND status IN ('RESERVED', 'PARKED') FOR UPDATE`,
      [vehicle_id]
    );

    if (activeParked.length > 0) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'This vehicle already has an active reservation or parking session.'
      });
    }

    // Lock target parking slot row using FOR UPDATE
    const [slots] = await connection.query('SELECT * FROM parking_slots WHERE id = ? FOR UPDATE', [slot_id]);
    if (slots.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: 'Selected parking slot does not exist.'
      });
    }

    const slot = slots[0];
    if (slot.status !== 'AVAILABLE') {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'Unable to reserve this slot. It may have just been reserved by another user.'
      });
    }

    // Validate slot type compatibility: Bike -> Two Wheeler, Car -> Four Wheeler
    const vehicle = vehicles[0];
    const isCompatible =
      (vehicle.vehicle_type === 'Bike' && slot.slot_type === 'Two Wheeler') ||
      (vehicle.vehicle_type === 'Car' && slot.slot_type === 'Four Wheeler');

    if (!isCompatible) {
      await connection.rollback();
      const requiredSlotType = vehicle.vehicle_type === 'Bike' ? 'Two Wheeler' : 'Four Wheeler';
      return res.status(400).json({
        success: false,
        message: `Incompatible slot type: Vehicle "${vehicle.vehicle_number}" (${vehicle.vehicle_type}) cannot be reserved in a ${slot.slot_type} slot. ${vehicle.vehicle_type} requires a ${requiredSlotType} slot.`
      });
    }

    // Update the slot status to RESERVED using the transaction connection
    const [updateResult] = await connection.query(
      'UPDATE parking_slots SET status = ? WHERE id = ? AND status = ?',
      ['RESERVED', slot_id, 'AVAILABLE']
    );

    if (updateResult.affectedRows === 0) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: 'Unable to reserve this slot. It may have just been reserved by another user.'
      });
    }

    const qrCodeStr = `QR-PARK-${slot.slot_number}-${Date.now().toString().slice(-6)}`;

    // Create RESERVED record using the transaction connection
    const [result] = await connection.query(
      `INSERT INTO parking_records 
       (vehicle_id, slot_id, reservation_time, entry_time, qr_code, status) 
       VALUES (?, ?, NOW(), NULL, ?, 'RESERVED')`,
      [vehicle_id, slot_id, qrCodeStr]
    );

    await connection.commit();

    return res.status(201).json({
      success: true,
      message: `Slot "${slot.slot_number}" successfully reserved for vehicle "${vehicles[0].vehicle_number}"! Timer will start upon arrival.`,
      reservation: {
        id: result.insertId,
        vehicle_id,
        slot_id,
        slot_number: slot.slot_number,
        reservation_time: new Date(),
        qr_code: qrCodeStr,
        cancellation_fee: CANCELLATION_FEE,
        expiry_minutes: RESERVATION_EXPIRY_MINUTES,
        status: 'RESERVED'
      }
    });
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rbErr) {
        console.error('Rollback Error:', rbErr);
      }
    }
    console.error('Client Parking Reserve Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error during slot reservation.',
      error: error.message
    });
  } finally {
    if (connection) {
      try {
        connection.release();
      } catch (relErr) {
        console.error('Connection Release Error:', relErr);
      }
    }
  }
};

// @desc    Verify QR Details before confirming arrival (Returns Reservation & Vehicle Info)
// @route   POST /api/client/parking/verify-qr-details
const verifyQrDetails = async (req, res) => {
  try {
    await autoExpireReservations();

    let { qr_code, slot_number, token } = req.body;
    let targetQr = (qr_code || token || '').trim();
    let targetSlot = (slot_number || '').trim();

    // If payload is a full URL, extract token and slot query parameters
    if (targetQr && targetQr.includes('?')) {
      const tokenMatch = targetQr.match(/[?&]token=([^&]+)/);
      const slotMatch = targetQr.match(/[?&]slot=([^&]+)/);
      if (tokenMatch) targetQr = decodeURIComponent(tokenMatch[1]);
      if (slotMatch) targetSlot = decodeURIComponent(slotMatch[1]);
    }

    let query = `
      SELECT pr.id AS record_id, pr.qr_code, pr.status AS record_status, pr.reservation_time,
             v.id AS vehicle_id, v.vehicle_number, v.vehicle_type, v.owner_name,
             ps.id AS slot_id, ps.slot_number, ps.slot_type, ps.status AS slot_status
      FROM parking_records pr
      JOIN vehicles v ON pr.vehicle_id = v.id
      JOIN parking_slots ps ON pr.slot_id = ps.id
      WHERE v.user_id = ? AND pr.status = 'RESERVED'
    `;
    let params = [req.user.id];

    if (targetQr) {
      query += ' AND (pr.qr_code = ? OR ps.slot_number = ?)';
      params.push(targetQr, targetSlot || targetQr);
    } else if (targetSlot) {
      query += ' AND ps.slot_number = ?';
      params.push(targetSlot);
    } else {
      return res.status(400).json({
        success: false,
        message: 'QR token or slot identifier is required.'
      });
    }

    const [records] = await pool.query(query, params);

    if (records.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'This QR code is not valid for your reservation.'
      });
    }

    const rec = records[0];

    res.status(200).json({
      success: true,
      reservation: {
        record_id: rec.record_id,
        slot_number: rec.slot_number,
        slot_type: rec.slot_type,
        vehicle_number: rec.vehicle_number,
        vehicle_type: rec.vehicle_type,
        owner_name: rec.owner_name,
        reservation_time: rec.reservation_time,
        status: rec.record_status,
        qr_code: rec.qr_code
      }
    });
  } catch (error) {
    console.error('Verify QR Details Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while verifying QR code.',
      error: error.message
    });
  }
};

// @desc    Confirm Vehicle Arrival (QR Code Scan / Arrival confirmation -> Parking Timer Starts!)
// @route   POST /api/client/parking/confirm-arrival
const confirmArrival = async (req, res) => {
  try {
    await autoExpireReservations();

    let { record_id, qr_code } = req.body;

    if (qr_code && typeof qr_code === 'string' && qr_code.includes('?')) {
      const tokenMatch = qr_code.match(/[?&]token=([^&]+)/);
      if (tokenMatch) qr_code = decodeURIComponent(tokenMatch[1]);
    }

    let query = 'SELECT pr.*, ps.slot_number FROM parking_records pr JOIN vehicles v ON pr.vehicle_id = v.id JOIN parking_slots ps ON pr.slot_id = ps.id WHERE v.user_id = ? AND pr.status = ?';
    let params = [req.user.id, 'RESERVED'];

    if (record_id && qr_code) {
      query += ' AND pr.id = ? AND (pr.qr_code = ? OR ps.slot_number = ?)';
      params.push(record_id, qr_code.trim(), qr_code.trim());
    } else if (record_id) {
      query += ' AND pr.id = ?';
      params.push(record_id);
    } else if (qr_code) {
      query += ' AND (pr.qr_code = ? OR ps.slot_number = ?)';
      params.push(qr_code.trim(), qr_code.trim());
    } else {
      return res.status(400).json({
        success: false,
        message: 'Record ID or QR code is required.'
      });
    }

    const [records] = await pool.query(query, params);

    if (records.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'This QR code is not valid for your reservation.'
      });
    }

    const record = records[0];
    const now = new Date();

    // Update record to PARKED, set entry_time to NOW()
    await pool.query(
      `UPDATE parking_records 
       SET status = 'PARKED', entry_time = ? 
       WHERE id = ?`,
      [now, record.id]
    );

    // Update slot status to OCCUPIED
    await pool.query(
      `UPDATE parking_slots SET status = 'OCCUPIED' WHERE id = ?`,
      [record.slot_id]
    );

    res.status(200).json({
      success: true,
      message: `Arrival confirmed for Slot "${record.slot_number}"! Parking timer started.`,
      active_parking: {
        record_id: record.id,
        slot_number: record.slot_number,
        entry_time: now,
        status: 'PARKED'
      }
    });
  } catch (error) {
    console.error('Confirm Arrival Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while confirming arrival.',
      error: error.message
    });
  }
};

// @desc    Cancel Reservation (With Mandatory Cancellation Fee)
// @route   POST /api/client/parking/cancel
const cancelReservation = async (req, res) => {
  try {
    const { record_id } = req.body;

    if (!record_id) {
      return res.status(400).json({
        success: false,
        message: 'Reservation record ID is required.'
      });
    }

    const [records] = await pool.query(
      `SELECT pr.*, v.vehicle_number, ps.slot_number 
       FROM parking_records pr
       JOIN vehicles v ON pr.vehicle_id = v.id
       JOIN parking_slots ps ON pr.slot_id = ps.id
       WHERE pr.id = ? AND v.user_id = ? AND pr.status = 'RESERVED'`,
      [record_id, req.user.id]
    );

    if (records.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Active reservation record not found or already cancelled.'
      });
    }

    const record = records[0];

    // Mark CANCELLED and store cancellation fee
    await pool.query(
      `UPDATE parking_records 
       SET status = 'CANCELLED', cancellation_fee = ? 
       WHERE id = ?`,
      [CANCELLATION_FEE, record_id]
    );

    // Free up slot
    await pool.query(
      `UPDATE parking_slots SET status = 'AVAILABLE' WHERE id = ?`,
      [record.slot_id]
    );

    res.status(200).json({
      success: true,
      message: `Reservation for slot "${record.slot_number}" cancelled successfully. Cancellation fee of ₹${CANCELLATION_FEE.toFixed(2)} applied.`,
      cancellation: {
        record_id: record.id,
        vehicle_number: record.vehicle_number,
        slot_number: record.slot_number,
        cancellation_fee: CANCELLATION_FEE,
        status: 'CANCELLED'
      }
    });
  } catch (error) {
    console.error('Cancel Reservation Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while cancelling reservation.',
      error: error.message
    });
  }
};

// @desc    Get Client's Active Parking / Reservations
// @route   GET /api/client/parking/active
const getClientActiveParking = async (req, res) => {
  try {
    await autoExpireReservations();

    const [records] = await pool.query(
      `SELECT pr.id, pr.reservation_time, pr.entry_time, pr.qr_code, pr.status, pr.cancellation_fee,
              v.id AS vehicle_id, v.vehicle_number, v.vehicle_type, v.owner_name,
              ps.id AS slot_id, ps.slot_number, ps.slot_type
       FROM parking_records pr
       JOIN vehicles v ON pr.vehicle_id = v.id
       JOIN parking_slots ps ON pr.slot_id = ps.id
       WHERE v.user_id = ? AND pr.status IN ('RESERVED', 'PARKED')
       ORDER BY pr.id DESC`,
      [req.user.id]
    );

    res.status(200).json({
      success: true,
      count: records.length,
      records,
      config: {
        cancellation_fee: CANCELLATION_FEE,
        reservation_expiry_minutes: RESERVATION_EXPIRY_MINUTES
      }
    });
  } catch (error) {
    console.error('Get Active Parking Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching active parking records.',
      error: error.message
    });
  }
};

// @desc    Get Client's Entire Parking History
// @route   GET /api/client/parking/history
const getClientParkingHistory = async (req, res) => {
  try {
    await autoExpireReservations();

    const [records] = await pool.query(
      `SELECT pr.id, pr.reservation_time, pr.entry_time, pr.exit_time, pr.duration_minutes, pr.parking_fee, pr.cancellation_fee, pr.status,
              v.id AS vehicle_id, v.vehicle_number, v.vehicle_type, v.owner_name,
              ps.id AS slot_id, ps.slot_number, ps.slot_type
       FROM parking_records pr
       JOIN vehicles v ON pr.vehicle_id = v.id
       JOIN parking_slots ps ON pr.slot_id = ps.id
       WHERE v.user_id = ?
       ORDER BY pr.id DESC`,
      [req.user.id]
    );

    res.status(200).json({
      success: true,
      count: records.length,
      records
    });
  } catch (error) {
    console.error('Get Parking History Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching parking history.',
      error: error.message
    });
  }
};

// @desc    Client Parking Exit (Checkout & Fee Calculation)
// @route   POST /api/client/parking/exit
const clientVehicleExit = async (req, res) => {
  try {
    const { record_id } = req.body;

    if (!record_id) {
      return res.status(400).json({
        success: false,
        message: 'Parking record ID is required.'
      });
    }

    const [records] = await pool.query(
      `SELECT pr.*, v.vehicle_number, v.vehicle_type, ps.slot_number 
       FROM parking_records pr
       JOIN vehicles v ON pr.vehicle_id = v.id
       JOIN parking_slots ps ON pr.slot_id = ps.id
       WHERE pr.id = ? AND v.user_id = ? AND pr.status = 'PARKED'`,
      [record_id, req.user.id]
    );

    if (records.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Active parked record not found.'
      });
    }

    const record = records[0];
    const exitTime = new Date();
    const entryTime = new Date(record.entry_time || record.reservation_time);

    const diffMs = exitTime.getTime() - entryTime.getTime();
    const durationMinutes = Math.max(1, Math.ceil(diffMs / (1000 * 60)));

    // Authoritative fee rule: ₹10 per 2-hour block (or part thereof)
    // Matches parkingController.js vehicleExit exactly.
    const parkingFee = Math.ceil(durationMinutes / 120) * 10;

    await pool.query(
      `UPDATE parking_records 
       SET exit_time = ?, duration_minutes = ?, parking_fee = ?, status = 'COMPLETED' 
       WHERE id = ?`,
      [exitTime, durationMinutes, parkingFee, record_id]
    );

    await pool.query(
      'UPDATE parking_slots SET status = ? WHERE id = ?',
      ['AVAILABLE', record.slot_id]
    );

    res.status(200).json({
      success: true,
      message: `Exit successful for vehicle "${record.vehicle_number}" from slot "${record.slot_number}"!`,
      receipt: {
        record_id: record.id,
        vehicle_number: record.vehicle_number,
        slot_number: record.slot_number,
        entry_time: record.entry_time,
        exit_time: exitTime,
        duration_minutes: durationMinutes,
        parking_fee: parkingFee
      }
    });
  } catch (error) {
    console.error('Client Vehicle Exit Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during vehicle checkout.',
      error: error.message
    });
  }
};

// @desc    Update Client Profile Information (Name, Email, Phone)
// @route   PUT /api/client/auth/profile
const updateClientProfile = async (req, res) => {
  try {
    const { name, email, phone } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Name is required.'
      });
    }

    if (!email || !email.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Email address is required.'
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    const cleanPhone = (phone || '').trim();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address.'
      });
    }

    // Check duplicate email
    const [existing] = await pool.query(
      'SELECT id FROM users WHERE email = ? AND id != ?',
      [cleanEmail, req.user.id]
    );

    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: `An account with email "${cleanEmail}" already exists.`
      });
    }

    // Update users table
    await pool.query(
      'UPDATE users SET name = ?, email = ? WHERE id = ?',
      [cleanName, cleanEmail, req.user.id]
    );

    // If phone provided, update owner_contact on user's vehicles and users table if column exists
    if (cleanPhone) {
      await pool.query(
        'UPDATE vehicles SET owner_contact = ? WHERE user_id = ?',
        [cleanPhone, req.user.id]
      );
      try {
        const [phoneCols] = await pool.query("SHOW COLUMNS FROM users LIKE 'phone'");
        if (phoneCols.length > 0) {
          await pool.query('UPDATE users SET phone = ? WHERE id = ?', [cleanPhone, req.user.id]);
        }
      } catch (colErr) {}
    }

    const updatedUser = {
      id: req.user.id,
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone || 'N/A',
      role: 'client'
    };

    const token = generateClientToken(updatedUser);

    res.status(200).json({
      success: true,
      message: 'Profile information updated successfully!',
      user: updatedUser,
      token
    });
  } catch (error) {
    console.error('Update Client Profile Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating profile.',
      error: error.message
    });
  }
};

// @desc    Change Client Account Password
// @route   PUT /api/client/auth/password
const changeClientPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password, new password, and confirm password are required.'
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long.'
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'New password and confirm password do not match.'
      });
    }

    const [rows] = await pool.query('SELECT password FROM users WHERE id = ?', [req.user.id]);
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User account not found.'
      });
    }

    const isMatch = await bcrypt.compare(currentPassword, rows[0].password);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect.'
      });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    await pool.query('UPDATE users SET password = ? WHERE id = ?', [passwordHash, req.user.id]);

    res.status(200).json({
      success: true,
      message: 'Password changed successfully!'
    });
  } catch (error) {
    console.error('Change Password Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while changing password.',
      error: error.message
    });
  }
};

// @desc    Update Registered Client Vehicle
// @route   PUT /api/client/vehicles/:id
const updateClientVehicle = async (req, res) => {
  try {
    const { id } = req.params;
    const { vehicle_number, vehicle_type, owner_contact } = req.body;

    if (!vehicle_number || !vehicle_number.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Vehicle number is required.'
      });
    }

    const cleanType = (vehicle_type || '').trim();
    if (!['Car', 'Bike'].includes(cleanType)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid vehicle type. Supported vehicle types are Car and Bike.'
      });
    }

    const formattedNumber = vehicle_number.trim().toUpperCase();
    const contact = (owner_contact || '').trim() || 'N/A';

    // Verify vehicle belongs to user
    const [vehicles] = await pool.query(
      'SELECT * FROM vehicles WHERE id = ? AND user_id = ?',
      [id, req.user.id]
    );

    if (vehicles.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Vehicle not found or you do not have permission to edit it.'
      });
    }

    // Check if vehicle has active parking or reservation
    const [active] = await pool.query(
      `SELECT id FROM parking_records WHERE vehicle_id = ? AND status IN ('RESERVED', 'PARKED')`,
      [id]
    );

    if (active.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot edit a vehicle while it has an active reservation or parking session.'
      });
    }

    // Check duplicate vehicle number
    const [existing] = await pool.query(
      'SELECT id FROM vehicles WHERE vehicle_number = ? AND id != ?',
      [formattedNumber, id]
    );

    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Vehicle number "${formattedNumber}" is already registered.`
      });
    }

    await pool.query(
      'UPDATE vehicles SET vehicle_number = ?, vehicle_type = ?, owner_contact = ? WHERE id = ? AND user_id = ?',
      [formattedNumber, cleanType, contact, id, req.user.id]
    );

    res.status(200).json({
      success: true,
      message: `Vehicle "${formattedNumber}" updated successfully!`,
      vehicle: {
        id: parseInt(id, 10),
        vehicle_number: formattedNumber,
        vehicle_type: cleanType,
        owner_contact: contact,
        user_id: req.user.id
      }
    });
  } catch (error) {
    console.error('Update Client Vehicle Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating vehicle.',
      error: error.message
    });
  }
};

module.exports = {
  registerClient,
  loginClient,
  getClientProfile,
  updateClientProfile,
  changeClientPassword,
  getPublicSlots,
  getClientVehicles,
  addClientVehicle,
  updateClientVehicle,
  deleteClientVehicle,
  clientVehicleReserve,
  verifyQrDetails,
  confirmArrival,
  cancelReservation,
  getClientActiveParking,
  getClientParkingHistory,
  clientVehicleExit
};
