const { pool } = require('../config/db');

// Parking fee rule: Rs.10 for every 2-hour block (or part thereof).
const FEE_PER_BLOCK = 10;
const BLOCK_MINUTES = 120;
// Tolerance for entry timestamps slightly ahead of server time (clock skew)
const CLOCK_SKEW_TOLERANCE_MS = 5 * 60 * 1000;

// Returns a valid Date, or null for NULL / empty / invalid / epoch-zero timestamps.
const parseValidTimestamp = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  if (d.getFullYear() < 2000) return null; // guards against 1970 / zero-date values
  return d;
};

// @desc    Vehicle Entry (Assign available slot & start timer)
// @route   POST /api/parking/entry
const vehicleEntry = async (req, res) => {
  const { vehicle_id, slot_id } = req.body;

  if (!vehicle_id || !slot_id) {
    return res.status(400).json({
      success: false,
      message: 'Vehicle ID and Parking Slot ID are required.'
    });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    // 1. Verify vehicle exists and lock vehicle row (serializes concurrent entry requests)
    const [vehicles] = await connection.query('SELECT * FROM vehicles WHERE id = ? FOR UPDATE', [vehicle_id]);
    if (vehicles.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: 'Vehicle not found.'
      });
    }

    // 2. Check if vehicle is already parked or has an active reservation
    const [activeParked] = await connection.query(
      'SELECT id FROM parking_records WHERE vehicle_id = ? AND status IN (?, ?) FOR UPDATE',
      [vehicle_id, 'PARKED', 'RESERVED']
    );

    if (activeParked.length > 0) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'This vehicle is already currently parked.'
      });
    }

    // 3. Verify slot exists and lock slot row (consistent hierarchy: vehicles -> parking_records -> parking_slots)
    const [slots] = await connection.query('SELECT * FROM parking_slots WHERE id = ? FOR UPDATE', [slot_id]);
    if (slots.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: 'Parking slot not found.'
      });
    }

    const slot = slots[0];
    if (slot.status !== 'AVAILABLE') {
      await connection.rollback();
      const statusDesc = slot.status === 'RESERVED' ? 'reserved' : 'occupied';
      return res.status(400).json({
        success: false,
        message: `Slot "${slot.slot_number}" is currently ${statusDesc}. Please choose an available slot.`
      });
    }

    // 4. Validate slot type compatibility: Bike -> Two Wheeler, Car -> Four Wheeler
    const vehicle = vehicles[0];
    const isCompatible =
      (vehicle.vehicle_type === 'Bike' && slot.slot_type === 'Two Wheeler') ||
      (vehicle.vehicle_type === 'Car' && slot.slot_type === 'Four Wheeler');

    if (!isCompatible) {
      await connection.rollback();
      const requiredSlotType = vehicle.vehicle_type === 'Bike' ? 'Two Wheeler' : 'Four Wheeler';
      return res.status(400).json({
        success: false,
        message: `Incompatible slot type: Vehicle "${vehicle.vehicle_number}" (${vehicle.vehicle_type}) cannot be parked in a ${slot.slot_type} slot. ${vehicle.vehicle_type} requires a ${requiredSlotType} slot.`
      });
    }

    // 5. Create parking entry record (save the actual entry timestamp)
    const entryTime = new Date();
    const [result] = await connection.query(
      'INSERT INTO parking_records (vehicle_id, slot_id, entry_time, status) VALUES (?, ?, ?, ?)',
      [vehicle_id, slot_id, entryTime, 'PARKED']
    );

    // 6. Update slot status to OCCUPIED
    await connection.query(
      'UPDATE parking_slots SET status = ? WHERE id = ?',
      ['OCCUPIED', slot_id]
    );

    await connection.commit();

    res.status(201).json({
      success: true,
      message: `Vehicle successfully parked in Slot "${slot.slot_number}"!`,
      parking_record: {
        id: result.insertId,
        vehicle_id,
        slot_id,
        slot_number: slot.slot_number,
        entry_time: entryTime,
        status: 'PARKED'
      }
    });
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('Vehicle Entry Rollback Error:', rollbackError);
      }
    }
    console.error('Vehicle Entry Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during vehicle entry.',
      error: error.message
    });
  } finally {
    if (connection) connection.release();
  }
};

// @desc    Vehicle Exit (Calculate duration & fee, free up slot)
// @route   POST /api/parking/exit
const vehicleExit = async (req, res) => {
  const { record_id } = req.body;

  if (!record_id) {
    return res.status(400).json({
      success: false,
      message: 'Parking record ID is required.'
    });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    // 1. Fetch active parking record initial data
    const [records] = await connection.query(
      `SELECT pr.*, v.vehicle_number, v.vehicle_type, ps.slot_number 
       FROM parking_records pr
       JOIN vehicles v ON pr.vehicle_id = v.id
       JOIN parking_slots ps ON pr.slot_id = ps.id
       WHERE pr.id = ? AND pr.status = ?`,
      [record_id, 'PARKED']
    );

    if (records.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: 'Active parking record not found or vehicle has already exited.'
      });
    }

    const record = records[0];

    // Lock rows in exact hierarchy order: vehicles -> parking_records -> parking_slots
    const [lockedVehicles] = await connection.query('SELECT * FROM vehicles WHERE id = ? FOR UPDATE', [record.vehicle_id]);
    const [lockedRecords] = await connection.query('SELECT * FROM parking_records WHERE id = ? FOR UPDATE', [record.id]);
    const [lockedSlots] = await connection.query('SELECT * FROM parking_slots WHERE id = ? FOR UPDATE', [record.slot_id]);

    // Verify record and slot still exist and record status is still 'PARKED' under lock
    if (
      lockedVehicles.length === 0 ||
      lockedRecords.length === 0 ||
      lockedSlots.length === 0 ||
      lockedRecords[0].status !== 'PARKED'
    ) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: 'Active parking record not found or vehicle has already exited.'
      });
    }

    const exitTime = new Date();
    const entryTime = parseValidTimestamp(record.entry_time);
    const entryTimeValid = entryTime !== null &&
      entryTime.getTime() <= exitTime.getTime() + CLOCK_SKEW_TOLERANCE_MS;

    // 2. Calculate duration in minutes (minimum 1 minute).
    // A missing/invalid entry time is never treated as 1970; fall back to the minimum charge.
    let durationMinutes = 1;
    if (entryTimeValid) {
      const diffMs = exitTime.getTime() - entryTime.getTime();
      durationMinutes = Math.max(1, Math.ceil(diffMs / (1000 * 60)));
    } else {
      console.warn(`Vehicle Exit: record #${record.id} has a missing or invalid entry_time; minimum fee applied.`);
    }

    // 3. Calculate Parking Fee (authoritative): Rs.10 per 2-hour block or part thereof
    const parkingFee = Math.ceil(durationMinutes / BLOCK_MINUTES) * FEE_PER_BLOCK;

    // 4. Update parking record
    await connection.query(
      `UPDATE parking_records 
       SET exit_time = ?, duration_minutes = ?, parking_fee = ?, status = ? 
       WHERE id = ?`,
      [exitTime, durationMinutes, parkingFee, 'COMPLETED', record_id]
    );

    // 5. Change slot status back to AVAILABLE only if no other active reservation/parking uses it
    const [otherActive] = await connection.query(
      `SELECT id FROM parking_records WHERE slot_id = ? AND status IN (?, ?) AND id != ? FOR UPDATE`,
      [record.slot_id, 'PARKED', 'RESERVED', record_id]
    );

    if (otherActive.length === 0) {
      await connection.query(
        'UPDATE parking_slots SET status = ? WHERE id = ?',
        ['AVAILABLE', record.slot_id]
      );
    }

    await connection.commit();

    res.status(200).json({
      success: true,
      message: `Vehicle "${record.vehicle_number}" exited slot "${record.slot_number}"!` +
        (entryTimeValid ? '' : ' Note: entry time was not recorded, so the minimum fee was applied.'),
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
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('Vehicle Exit Rollback Error:', rollbackError);
      }
    }
    console.error('Vehicle Exit Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during vehicle exit.',
      error: error.message
    });
  } finally {
    if (connection) connection.release();
  }
};

// @desc    Get all parking records with vehicle & slot details
// @route   GET /api/parking/records
const getParkingRecords = async (req, res) => {
  try {
    const [records] = await pool.query(
      `SELECT pr.id, pr.reservation_time, pr.entry_time, pr.exit_time, pr.duration_minutes, pr.parking_fee, pr.cancellation_fee, pr.status,
              v.id AS vehicle_id, v.vehicle_number, v.vehicle_type, COALESCE(u.name, v.owner_name) AS owner_name, v.owner_contact, COALESCE(u.email, 'N/A') AS client_email,
              ps.id AS slot_id, ps.slot_number, ps.slot_type
       FROM parking_records pr
       JOIN vehicles v ON pr.vehicle_id = v.id
       JOIN parking_slots ps ON pr.slot_id = ps.id
       LEFT JOIN users u ON v.user_id = u.id
       ORDER BY pr.id DESC`
    );

    res.status(200).json({
      success: true,
      count: records.length,
      records
    });
  } catch (error) {
    console.error('Get Parking Records Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching parking records.',
      error: error.message
    });
  }
};

// @desc    Admin Cancel Reservation (With Mandatory Cancellation Fee)
// @route   POST /api/parking/cancel-reservation
const cancelReservationAdmin = async (req, res) => {
  try {
    const { record_id } = req.body;
    const CANCELLATION_FEE = 20.00;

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
       WHERE pr.id = ? AND pr.status = 'RESERVED'`,
      [record_id]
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
      message: `Reservation for slot "${record.slot_number}" cancelled successfully by Admin. Cancellation fee of ₹${CANCELLATION_FEE.toFixed(2)} applied.`,
      cancellation: {
        record_id: record.id,
        vehicle_number: record.vehicle_number,
        slot_number: record.slot_number,
        cancellation_fee: CANCELLATION_FEE,
        status: 'CANCELLED'
      }
    });
  } catch (error) {
    console.error('Admin Cancel Reservation Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while cancelling reservation.',
      error: error.message
    });
  }
};

// @desc    Generate Real QR Code Image Data URL
// @route   GET /api/parking/qrcode
const generateQrCodeImage = async (req, res) => {
  try {
    const QRCode = require('qrcode');
    let text = req.query.text || '';
    const slot = req.query.slot || '';
    const token = req.query.token || '';

    // Determine Base URL: APP_BASE_URL env var > req.headers.host > localhost fallback
    let baseUrl = process.env.APP_BASE_URL;
    if (!baseUrl) {
      const host = req.headers.host || 'localhost:5000';
      const protocol = req.protocol || 'http';
      baseUrl = `${protocol}://${host}`;
    }
    baseUrl = baseUrl.replace(/\/+$/, '');

    let qrUrl = '';
    if (text && (text.startsWith('http://') || text.startsWith('https://'))) {
      qrUrl = text;
    } else {
      let targetToken = token || text || 'QR-PARK-DEFAULT';
      let targetSlot = slot;

      // Extract slot if text has QR-PARK-[SLOT]-[TOKEN] format
      if (!targetSlot && typeof text === 'string') {
        const parts = text.split('-');
        if (parts.length >= 3) {
          targetSlot = parts[2];
        }
      }

      const queryParams = new URLSearchParams();
      if (targetSlot) queryParams.set('slot', targetSlot);
      queryParams.set('token', targetToken);

      qrUrl = `${baseUrl}/client/scan?${queryParams.toString()}`;
    }

    const dataUrl = await QRCode.toDataURL(qrUrl, {
      errorCorrectionLevel: 'H',
      type: 'image/png',
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff'
      }
    });

    res.status(200).json({
      success: true,
      dataUrl,
      text: qrUrl
    });
  } catch (error) {
    console.error('QR Generation Error:', error);
    res.status(500).json({
      success: false,
      message: 'Error generating QR code image.',
      error: error.message
    });
  }
};

// @desc    Admin Delete Parking Record
// @route   DELETE /api/parking/records/:id
const deleteParkingRecord = async (req, res) => {
  try {
    const { id } = req.params;
    const recordId = parseInt(id, 10);

    if (!recordId || isNaN(recordId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid parking record ID.'
      });
    }

    const [records] = await pool.query(
      `SELECT pr.*, v.vehicle_number, ps.slot_number 
       FROM parking_records pr
       JOIN vehicles v ON pr.vehicle_id = v.id
       JOIN parking_slots ps ON pr.slot_id = ps.id
       WHERE pr.id = ?`,
      [recordId]
    );

    if (records.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Parking record not found.'
      });
    }

    const record = records[0];

    // Data Safety: active parking/reservation records cannot be deleted directly
    if (record.status === 'PARKED' || record.status === 'RESERVED') {
      return res.status(400).json({
        success: false,
        message: `Cannot delete active record #${record.id} (${record.status}). Please checkout or cancel the session first.`
      });
    }

    await pool.query('DELETE FROM parking_records WHERE id = ?', [recordId]);

    res.status(200).json({
      success: true,
      message: `Parking record #${recordId} (${record.vehicle_number} - Slot ${record.slot_number}) deleted successfully.`
    });
  } catch (error) {
    console.error('Delete Parking Record Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while deleting parking record.',
      error: error.message
    });
  }
};

module.exports = {
  vehicleEntry,
  vehicleExit,
  getParkingRecords,
  cancelReservationAdmin,
  generateQrCodeImage,
  deleteParkingRecord
};
