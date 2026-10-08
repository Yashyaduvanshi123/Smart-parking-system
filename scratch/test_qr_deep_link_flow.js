const mysql = require('mysql2/promise');
require('dotenv').config();

const API_BASE = 'http://localhost:5000/api';

async function runTest() {
  console.log('--- Starting Comprehensive QR Deep-Link & Verification Test ---');

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'smart_parking_db'
  });

  try {
    // 1. Test QR Image Generation output format
    console.log('\n[1/6] Testing QR Code Image Generation Endpoint...');
    const qrRes = await fetch(`${API_BASE}/parking/qrcode?text=QR-PARK-TEST-123456&slot=A101`);
    const qrData = await qrRes.json();
    console.log('QR Generator Response Text:', qrData.text);
    if (!qrData.text.includes('/client/scan?slot=A101&token=QR-PARK-TEST-123456')) {
      throw new Error(`QR content should be deep link URL, got: ${qrData.text}`);
    }
    console.log('✓ PASS: QR code contains proper deep link URL instead of raw token!');

    // 2. Client Registration / Login
    console.log('\n[2/6] Authenticating Client User...');
    const testEmail = `testqr_${Date.now()}@example.com`;
    const testPassword = 'Password123!';
    
    const regRes = await fetch(`${API_BASE}/client/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'QR Test User',
        email: testEmail,
        password: testPassword,
        confirmPassword: testPassword
      })
    });
    const regData = await regRes.json();
    if (!regRes.ok) throw new Error(`Registration failed: ${regData.message}`);

    const clientToken = regData.token;
    const clientHeaders = { 
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${clientToken}` 
    };
    console.log('✓ PASS: Client registered successfully. User ID:', regData.user.id);

    // 3. Add Vehicle & Reserve Slot
    console.log('\n[3/6] Registering Vehicle & Reserving Slot...');
    const vehNumber = `QR${Math.floor(1000 + Math.random() * 9000)}AB`;
    const vehRes = await fetch(`${API_BASE}/client/vehicles`, {
      method: 'POST',
      headers: clientHeaders,
      body: JSON.stringify({
        vehicle_number: vehNumber,
        vehicle_type: 'Car',
        owner_contact: '9876543210'
      })
    });
    const vehData = await vehRes.json();
    if (!vehRes.ok) throw new Error(`Vehicle registration failed: ${vehData.message}`);
    const vehicleId = vehData.vehicle.id;

    // Get an available slot
    const slotsRes = await fetch(`${API_BASE}/client/slots`);
    const slotsData = await slotsRes.json();
    const availSlot = slotsData.slots.find(s => s.status === 'AVAILABLE');
    if (!availSlot) throw new Error('No available parking slot found in DB');

    const reserveRes = await fetch(`${API_BASE}/client/parking/reserve`, {
      method: 'POST',
      headers: clientHeaders,
      body: JSON.stringify({
        vehicle_id: vehicleId,
        slot_id: availSlot.id
      })
    });
    const reserveData = await reserveRes.json();
    if (!reserveRes.ok) throw new Error(`Reservation failed: ${reserveData.message}`);

    const reservation = reserveData.reservation;
    console.log(`✓ PASS: Slot ${reservation.slot_number} reserved. Record ID: ${reservation.id}, QR Token: ${reservation.qr_code}`);

    // Verify DB initial state
    const [rowsInit] = await connection.execute(
      'SELECT status, entry_time FROM parking_records WHERE id = ?',
      [reservation.id]
    );
    console.log('DB Reservation Status:', rowsInit[0].status, '| Entry Time:', rowsInit[0].entry_time);
    if (rowsInit[0].status !== 'RESERVED' || rowsInit[0].entry_time !== null) {
      throw new Error('Initial DB state is not RESERVED / entry_time NULL');
    }

    // 4. Verify QR details via endpoint (Simulating /client/scan landing page verification)
    console.log('\n[4/6] Testing Backend QR Verification Endpoint (POST /api/client/parking/verify-qr-details)...');
    
    // Case A: Valid QR payload (URL format)
    const deepLinkUrl = `http://localhost:5000/client/scan?slot=${reservation.slot_number}&token=${reservation.qr_code}`;
    const verifyValidRes = await fetch(`${API_BASE}/client/parking/verify-qr-details`, {
      method: 'POST',
      headers: clientHeaders,
      body: JSON.stringify({
        qr_code: deepLinkUrl
      })
    });
    const verifyValidData = await verifyValidRes.json();
    if (!verifyValidRes.ok) throw new Error(`QR Verification failed: ${verifyValidData.message}`);

    console.log('Valid QR Verification Response:', verifyValidData.reservation.slot_number, verifyValidData.reservation.vehicle_number);
    if (verifyValidData.reservation.slot_number !== reservation.slot_number) {
      throw new Error('QR Verification returned incorrect slot number');
    }
    console.log('✓ PASS: Valid QR verification succeeded with correct details!');

    // Case B: Invalid QR payload
    console.log('Testing Invalid QR token verification...');
    const verifyInvalidRes = await fetch(`${API_BASE}/client/parking/verify-qr-details`, {
      method: 'POST',
      headers: clientHeaders,
      body: JSON.stringify({
        qr_code: 'INVALID_TOKEN_99999'
      })
    });
    const verifyInvalidData = await verifyInvalidRes.json();
    if (verifyInvalidRes.status === 404) {
      console.log('✓ PASS: Invalid QR properly rejected with 404:', verifyInvalidData.message);
    } else {
      throw new Error(`Expected 404 for invalid QR but got ${verifyInvalidRes.status}`);
    }

    // 5. Confirm Arrival & Start Parking
    console.log('\n[5/6] Confirming Arrival (RESERVED -> OCCUPIED)...');
    const arrivalRes = await fetch(`${API_BASE}/client/parking/confirm-arrival`, {
      method: 'POST',
      headers: clientHeaders,
      body: JSON.stringify({
        record_id: reservation.id,
        qr_code: deepLinkUrl
      })
    });
    const arrivalData = await arrivalRes.json();
    if (!arrivalRes.ok) throw new Error(`Confirm arrival failed: ${arrivalData.message}`);

    console.log('Arrival Response Message:', arrivalData.message);

    // Verify DB state after arrival confirmation
    const [rowsParked] = await connection.execute(
      'SELECT status, entry_time FROM parking_records WHERE id = ?',
      [reservation.id]
    );
    const [slotParked] = await connection.execute(
      'SELECT status FROM parking_slots WHERE id = ?',
      [availSlot.id]
    );

    console.log('DB Record Status:', rowsParked[0].status, '| Entry Time:', rowsParked[0].entry_time);
    console.log('DB Slot Status:', slotParked[0].status);

    if (rowsParked[0].status !== 'PARKED' || !rowsParked[0].entry_time || slotParked[0].status !== 'OCCUPIED') {
      throw new Error('DB verification failed post-arrival confirmation!');
    }
    console.log('✓ PASS: RESERVED -> PARKED transition verified in DB with non-null entry_time!');

    // 6. Complete Exit Flow
    console.log('\n[6/6] Exiting Parking & Verification...');
    const exitRes = await fetch(`${API_BASE}/client/parking/exit`, {
      method: 'POST',
      headers: clientHeaders,
      body: JSON.stringify({
        record_id: reservation.id
      })
    });
    const exitData = await exitRes.json();
    if (!exitRes.ok) throw new Error(`Exit failed: ${exitData.message}`);

    console.log('Exit Receipt Fee:', exitData.receipt.parking_fee);

    const [rowsCompleted] = await connection.execute(
      'SELECT status, exit_time, parking_fee FROM parking_records WHERE id = ?',
      [reservation.id]
    );
    const [slotFreed] = await connection.execute(
      'SELECT status FROM parking_slots WHERE id = ?',
      [availSlot.id]
    );

    if (rowsCompleted[0].status !== 'COMPLETED' || slotFreed[0].status !== 'AVAILABLE') {
      throw new Error('Exit completion DB state mismatch');
    }
    console.log('✓ PASS: Parking completed and slot freed to AVAILABLE!');

    console.log('\n🎉 ALL 6 VERIFICATION STEPS PASSED 100% SUCCESSFULLY! 🎉');
  } finally {
    await connection.end();
  }
}

runTest().catch(err => {
  console.error('❌ Test Failed:', err.message);
  process.exit(1);
});
