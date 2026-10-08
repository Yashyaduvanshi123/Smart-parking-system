const express = require('express');
const router = express.Router();
const { createSlot, getAllSlots } = require('../controllers/slotController');
const { protect } = require('../middleware/authMiddleware');

// Protect all slot management routes
router.use(protect);

router.post('/', createSlot);
router.get('/', getAllSlots);

module.exports = router;
