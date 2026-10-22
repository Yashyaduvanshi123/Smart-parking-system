const { pool } = require('../config/db');

// @desc    Get real-time dashboard statistics
// @route   GET /api/dashboard/stats
const getDashboardStats = async (req, res) => {
  try {
    // 1. Total parking slots
    const [[{ total_slots }]] = await pool.query(
      'SELECT COUNT(*) AS total_slots FROM parking_slots'
    );

    // 2. Available slots
    const [[{ available_slots }]] = await pool.query(
      'SELECT COUNT(*) AS available_slots FROM parking_slots WHERE status = ?',
      ['AVAILABLE']
    );

    // 3. Occupied slots
    const [[{ occupied_slots }]] = await pool.query(
      'SELECT COUNT(*) AS occupied_slots FROM parking_slots WHERE status = ?',
      ['OCCUPIED']
    );

    // 4. Registered vehicles
    const [[{ total_vehicles }]] = await pool.query(
      'SELECT COUNT(*) AS total_vehicles FROM vehicles'
    );

    // 5. Active parkings currently inside
    const [[{ active_parkings }]] = await pool.query(
      'SELECT COUNT(*) AS active_parkings FROM parking_records WHERE status = ?',
      ['PARKED']
    );

    res.status(200).json({
      success: true,
      stats: {
        total_slots: total_slots || 0,
        available_slots: available_slots || 0,
        occupied_slots: occupied_slots || 0,
        total_vehicles: total_vehicles || 0,
        active_parkings: active_parkings || 0
      }
    });
  } catch (error) {
    console.error('Dashboard Stats Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching dashboard statistics.',
      error: error.message
    });
  }
};

module.exports = {
  getDashboardStats
};
