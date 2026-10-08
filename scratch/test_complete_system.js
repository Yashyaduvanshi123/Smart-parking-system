const mysql = require('mysql2/promise');
require('dotenv').config();

const API_BASE = 'http://localhost:5000/api';

async function runFullSuite() {
  console.log('===========================================================');
  console.log('  SMART PARKING SYSTEM - FULL END-TO-END VERIFICATION  ');
  console.log('===========================================================');

  const db = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'smart_parking_db'
  });

  try {
    // 1. Admin Account Registration & Login
    console.log('\n[1/9] Admin Registration & Authentication...');
    const adminEmail = `admin_${Date.now()}@smartparking.com`;
    const adminPassword = 'AdminPassword123!';
    const adminRegRes = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Suite Test Admin',
        email: adminEmail,
        password: adminPassword,
        confirmPassword: adminPassword
      })
    });
    const adminRegData = await adminRegRes.json();
    if (!adminRegRes.ok) throw new Error(`Admin registration failed: ${adminRegData.message}`);
    const adminHeaders = { 'Authorization': `Bearer ${adminRegData.token}`, 'Content-Type': 'application/json' };
    console.log('✓ PASS: Admin registered & logged in successfully.');

    // 2. Client Account Creation & Login
    console.log('\n[2/9] Client Registration & Authentication...');
    const clientEmail = `suite_client_${Date.now()}@example.com`;
    const clientPassword = 'ClientPassword123!';
    const regRes = await fetch(`${API_BASE}/client/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Suite Test Client',
        email: clientEmail,
        password: clientPassword,
        confirmPassword: clientPassword
      })
    });
    const regData = await regRes.json();
    if (!regRes.ok) throw new Error(`Client registration failed: ${regData.message}`);
    const clientHeaders = { 'Authorization': `Bearer ${regData.token}`, 'Content-Type': 'application/json' };
    console.log('✓ PASS: Client account created. User ID:', regData.user.id);

    // 3. Register Vehicle for Client
    console.log('\n[3/9] Registering Vehicle for Client...');
    const vehNum = `MP07${Math.floor(1000 + Math.random() * 9000)}`;
    const vehRes = await fetch(`${API_BASE}/client/vehicles`, {
      method: 'POST',
      headers: clientHeaders,
      body: JSON.stringify({
        vehicle_number: vehNum,
        vehicle_type: 'Car',
        owner_contact: '9988776655'
      })
    });
    const vehData = await vehRes.json();
    if (!vehRes.ok) throw new Error(`Vehicle registration failed: ${vehData.message}`);
    const vehicleId = vehData.vehicle.id;
    console.log(`✓ PASS: Vehicle ${vehNum} registered.`);

    // 4. Client Reserve Available Slot
    console.log('\n[4/9] Reserving Parking Slot...');
    const slotsRes = await fetch(`${API_BASE}/client/slots`);
    const slotsData = await slotsRes.json();
    const availableSlot = slotsData.slots.find(s => s.status === 'AVAILABLE');
    if (!availableSlot) throw new Error('No available parking slot found.');

    const reserveRes = await fetch(`${API_BASE}/client/parking/reserve`, {
      method: 'POST',
      headers: clientHeaders,
      body: JSON.stringify({ vehicle_id: vehicleId, slot_id: availableSlot.id })
    });
    const reserveData = await reserveRes.json();
    if (!reserveRes.ok) throw new Error(`Reservation failed: ${reserveData.message}`);
    const resId = reserveData.reservation.id;
    const qrToken = reserveData.reservation.qr_code;
    const slotNumber = reserveData.reservation.slot_number;
    console.log(`✓ PASS: Slot ${slotNumber} reserved. Record ID: ${resId}`);

    // Verify DB state
    const [dbRes1] = await db.execute('SELECT status, entry_time FROM parking_records WHERE id = ?', [resId]);
    if (dbRes1[0].status !== 'RESERVED' || dbRes1[0].entry_time !== null) {
      throw new Error(`DB state invalid: status=${dbRes1[0].status}, entry_time=${dbRes1[0].entry_time}`);
    }
    console.log('✓ PASS: DB verified: status = RESERVED, entry_time = NULL.');

    // 5. Admin Portal Verification of Reservation Details
    console.log('\n[5/9] Checking Admin Portal Records Visibility...');
    const adminRecRes = await fetch(`${API_BASE}/parking/records`, { headers: adminHeaders });
    const adminRecData = await adminRecRes.json();
    const foundAdminRecord = adminRecData.records.find(r => r.id === resId);
    if (!foundAdminRecord) throw new Error('Reserved record not visible in Admin portal');
    console.log('Admin record details:', {
      client_name: foundAdminRecord.owner_name,
      client_email: foundAdminRecord.client_email,
      vehicle_number: foundAdminRecord.vehicle_number,
      vehicle_type: foundAdminRecord.vehicle_type,
      status: foundAdminRecord.status
    });
    if (foundAdminRecord.client_email !== clientEmail || foundAdminRecord.vehicle_number !== vehNum) {
      throw new Error('Admin portal record details mismatch');
    }
    console.log('✓ PASS: Admin Portal displays full client, vehicle, and reservation details.');

    // 6. QR Code Image URL Verification
    console.log('\n[6/9] Verifying Generated QR Image URL Content...');
    const qrImageRes = await fetch(`${API_BASE}/parking/qrcode?text=${encodeURIComponent(qrToken)}&slot=${encodeURIComponent(slotNumber)}`);
    const qrImageData = await qrImageRes.json();
    console.log('Encoded QR Image Text:', qrImageData.text);
    if (!qrImageData.text.includes(`/client/scan?slot=${encodeURIComponent(slotNumber)}&token=${encodeURIComponent(qrToken)}`)) {
      throw new Error(`QR image text is not a proper deep-link URL: ${qrImageData.text}`);
    }
    console.log('✓ PASS: Generated QR image contains URL pointing to /client/scan deep link.');

    // 7. Client QR Scan Landing Verification (POST /api/client/parking/verify-qr-details)
    console.log('\n[7/9] Testing Client QR Verification Landing Page Logic...');
    const qrUrl = qrImageData.text;
    const verifyRes = await fetch(`${API_BASE}/client/parking/verify-qr-details`, {
      method: 'POST',
      headers: clientHeaders,
      body: JSON.stringify({ qr_code: qrUrl })
    });
    const verifyData = await verifyRes.json();
    if (!verifyRes.ok) throw new Error(`QR Verification endpoint failed: ${verifyData.message}`);
    console.log('QR Verification Output:', {
      slot: verifyData.reservation.slot_number,
      vehicle: verifyData.reservation.vehicle_number,
      status: verifyData.reservation.status
    });
    if (verifyData.reservation.slot_number !== slotNumber || verifyData.reservation.vehicle_number !== vehNum) {
      throw new Error('QR Verification returned mismatched slot or vehicle info.');
    }
    console.log('✓ PASS: QR verification returns exact parking slot, vehicle, and reservation details.');

    // 8. Confirm Arrival (RESERVED -> OCCUPIED)
    console.log('\n[8/9] Confirming Arrival (RESERVED -> OCCUPIED & Parking Timer Start)...');
    const arrivalRes = await fetch(`${API_BASE}/client/parking/confirm-arrival`, {
      method: 'POST',
      headers: clientHeaders,
      body: JSON.stringify({ record_id: resId, qr_code: qrUrl })
    });
    const arrivalData = await arrivalRes.json();
    if (!arrivalRes.ok) throw new Error(`Confirm arrival failed: ${arrivalData.message}`);
    console.log('Arrival Response Message:', arrivalData.message);

    // Verify DB post-arrival state
    const [dbRes2] = await db.execute('SELECT status, entry_time FROM parking_records WHERE id = ?', [resId]);
    const [dbSlot2] = await db.execute('SELECT status FROM parking_slots WHERE id = ?', [availableSlot.id]);
    if (dbRes2[0].status !== 'PARKED' || dbRes2[0].entry_time === null || dbSlot2[0].status !== 'OCCUPIED') {
      throw new Error(`DB arrival state mismatch: record_status=${dbRes2[0].status}, entry_time=${dbRes2[0].entry_time}, slot_status=${dbSlot2[0].status}`);
    }
    console.log('✓ PASS: DB state updated to PARKED / OCCUPIED with valid entry_time.');

    // 9. Exit Parking & History Verification
    console.log('\n[9/9] Client Exiting Parking Session...');
    const exitRes = await fetch(`${API_BASE}/client/parking/exit`, {
      method: 'POST',
      headers: clientHeaders,
      body: JSON.stringify({ record_id: resId })
    });
    const exitData = await exitRes.json();
    if (!exitRes.ok) throw new Error(`Client exit failed: ${exitData.message}`);
    console.log('Exit Receipt:', exitData.receipt);

    // Verify history & DB final state
    const [dbRes3] = await db.execute('SELECT status, exit_time, parking_fee FROM parking_records WHERE id = ?', [resId]);
    const [dbSlot3] = await db.execute('SELECT status FROM parking_slots WHERE id = ?', [availableSlot.id]);
    if (dbRes3[0].status !== 'COMPLETED' || dbRes3[0].exit_time === null || dbSlot3[0].status !== 'AVAILABLE') {
      throw new Error('DB exit final state mismatch');
    }
    console.log('✓ PASS: Parking record COMPLETED and slot freed to AVAILABLE.');

    console.log('\n===========================================================');
    console.log('🎉 ALL 9 END-TO-END SYSTEM TESTS PASSED SUCCESSFULLY! 🎉');
    console.log('===========================================================');
  } finally {
    await db.end();
  }
}

runFullSuite().catch(err => {
  console.error('\n❌ TEST SUITE FAILED:', err.message);
  process.exit(1);
});
