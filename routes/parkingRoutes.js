const express = require('express');
const router = express.Router();
const {
  vehicleEntry,
  vehicleExit,
  getParkingRecords,
  cancelReservationAdmin,
  generateQrCodeImage,
  deleteParkingRecord
} = require('../controllers/parkingController');
const { protect } = require('../middleware/authMiddleware');

// Public route for QR image generation
router.get('/qrcode', generateQrCodeImage);

// Protect all parking management routes
router.use(protect);

router.post('/entry', vehicleEntry);
router.post('/exit', vehicleExit);
router.post('/cancel-reservation', cancelReservationAdmin);
router.get('/records', getParkingRecords);
router.delete('/records/:id', deleteParkingRecord);

module.exports = router;
