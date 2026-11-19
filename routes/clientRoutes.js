const express = require('express');
const router = express.Router();
const {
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
} = require('../controllers/clientController');
const { protectClient } = require('../middleware/clientAuthMiddleware');

// Public Client Endpoints
router.post('/auth/register', registerClient);
router.post('/auth/login', loginClient);
router.get('/slots', getPublicSlots);

// Protected Client Endpoints (Require Client Token)
router.get('/auth/me', protectClient, getClientProfile);
router.put('/auth/profile', protectClient, updateClientProfile);
router.put('/auth/password', protectClient, changeClientPassword);

router.get('/vehicles', protectClient, getClientVehicles);
router.post('/vehicles', protectClient, addClientVehicle);
router.put('/vehicles/:id', protectClient, updateClientVehicle);
router.delete('/vehicles/:id', protectClient, deleteClientVehicle);

// Reservation & Parking Flow
router.post('/parking/reserve', protectClient, clientVehicleReserve);
router.post('/parking/verify-qr-details', protectClient, verifyQrDetails);
router.post('/parking/confirm-arrival', protectClient, confirmArrival);
router.post('/parking/cancel', protectClient, cancelReservation);

router.get('/parking/active', protectClient, getClientActiveParking);
router.get('/parking/history', protectClient, getClientParkingHistory);
router.post('/parking/exit', protectClient, clientVehicleExit);

module.exports = router;
