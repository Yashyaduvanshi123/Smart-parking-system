const express = require('express');
const router = express.Router();
const {
  registerVehicle,
  getAllVehicles,
  getVehicleById
} = require('../controllers/vehicleController');
const { protect } = require('../middleware/authMiddleware');

// Protect all vehicle management routes
router.use(protect);

router.post('/', registerVehicle);
router.get('/', getAllVehicles);
router.get('/:id', getVehicleById);

module.exports = router;
