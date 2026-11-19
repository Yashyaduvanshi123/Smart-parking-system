// Smart Parking System - Main UI Logic (Vanilla JS)

document.addEventListener('DOMContentLoaded', () => {
  // DOM Element References
  const loginOverlay = document.getElementById('loginOverlay');
  const loginView = document.getElementById('loginView');
  const registerView = document.getElementById('registerView');
  const btnToggleRegister = document.getElementById('btnToggleRegister');
  const btnToggleLogin = document.getElementById('btnToggleLogin');

  const navUserInfo = document.getElementById('navUserInfo');
  const adminUsername = document.getElementById('adminUsername');
  const dashboardMain = document.getElementById('dashboardMain');
  const btnLogout = document.getElementById('btnLogout');
  const btnLogoutSidebar = document.getElementById('btnLogoutSidebar');

  // Sidebar & Navigation Elements
  const appSidebar = document.getElementById('appSidebar');
  const btnSidebarToggle = document.getElementById('btnSidebarToggle');
  const navItems = document.querySelectorAll('.nav-item');
  const pageTitleHeading = document.getElementById('pageTitleHeading');

  // Stats Elements
  const statTotalSlots = document.getElementById('statTotalSlots');
  const statAvailableSlots = document.getElementById('statAvailableSlots');
  const statOccupiedSlots = document.getElementById('statOccupiedSlots');
  const statTotalVehicles = document.getElementById('statTotalVehicles');

  // Visual Slots Map Container
  const slotsContainer = document.getElementById('slotsContainer');
  const btnRefreshSlots = document.getElementById('btnRefreshSlots');

  // Forms & Select Inputs
  const formLogin = document.getElementById('formLogin');
  const formRegisterAdmin = document.getElementById('formRegisterAdmin');
  const formRegisterVehicle = document.getElementById('formRegisterVehicle');
  const formParkingEntry = document.getElementById('formParkingEntry');
  const formCreateSlot = document.getElementById('formCreateSlot');
  const entryVehicleSelect = document.getElementById('entryVehicleSelect');
  const entrySlotSelect = document.getElementById('entrySlotSelect');

  // Table Body & Search Elements
  const recordsTableBody = document.getElementById('recordsTableBody');
  const inputSearchRecords = document.getElementById('inputSearchRecords');
  const btnResetSearchRecords = document.getElementById('btnResetSearchRecords');
  const searchRecordCountBadge = document.getElementById('searchRecordCountBadge');

  // Delete Record Modal Elements
  const adminDeleteRecordModal = document.getElementById('adminDeleteRecordModal');
  const btnCloseAdminDeleteRecordModal = document.getElementById('btnCloseAdminDeleteRecordModal');
  const btnDismissAdminDeleteRecord = document.getElementById('btnDismissAdminDeleteRecord');
  const btnConfirmAdminDeleteRecord = document.getElementById('btnConfirmAdminDeleteRecord');
  const adminDeleteRecordIdLabel = document.getElementById('adminDeleteRecordIdLabel');
  const adminDeleteVehicleNumber = document.getElementById('adminDeleteVehicleNumber');
  const adminDeleteSlotNumber = document.getElementById('adminDeleteSlotNumber');
  const adminDeleteRecordStatus = document.getElementById('adminDeleteRecordStatus');

  let cachedRecords = [];
  let currentAdminDeleteRecordId = null;

  // Exit Modal Elements
  const exitModalOverlay = document.getElementById('exitModalOverlay');
  const btnCloseExitModal = document.getElementById('btnCloseExitModal');
  const exitReceiptDetails = document.getElementById('exitReceiptDetails');
  const btnConfirmExit = document.getElementById('btnConfirmExit');

  let currentPendingExitRecordId = null;

  // Process URL Parameters (e.g. Google OAuth redirect params)
  handleOAuthParams();

  // Initialize Session Check
  checkSession();

  function handleOAuthParams() {
    const urlParams = new URLSearchParams(window.location.search);
    const authToken = urlParams.get('auth_token');
    const adminParam = urlParams.get('admin');
    const authError = urlParams.get('error');

    if (authError) {
      showToast(`Google Authentication error: ${authError}`, 'error');
      // Clean query string from browser URL
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (authToken && adminParam) {
      try {
        const adminObj = JSON.parse(decodeURIComponent(adminParam));
        localStorage.setItem('smart_parking_token', authToken);
        localStorage.setItem('smart_parking_admin', JSON.stringify(adminObj));
        showToast(`Welcome back, ${adminObj.name || 'Admin'}! Signed in via Google.`, 'success');
        // Clean query string from browser URL
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch (err) {
        console.error('Error parsing OAuth params:', err);
      }
    }
  }

  function checkSession() {
    const savedAdmin = localStorage.getItem('smart_parking_admin');
    const savedToken = localStorage.getItem('smart_parking_token');

    if (savedAdmin && savedToken) {
      const admin = JSON.parse(savedAdmin);
      if (adminUsername) adminUsername.textContent = admin.name || admin.username || 'Admin User';
      loginOverlay.classList.remove('active');
      if (navUserInfo) navUserInfo.style.display = 'flex';
      dashboardMain.style.display = 'block';
      loadDashboardData();
    } else {
      loginOverlay.classList.add('active');
      if (navUserInfo) navUserInfo.style.display = 'none';
      dashboardMain.style.display = 'none';
    }
  }

  // Toggle View between Login and Register
  if (btnToggleRegister) {
    btnToggleRegister.addEventListener('click', () => {
      loginView.style.display = 'none';
      registerView.style.display = 'block';
    });
  }

  if (btnToggleLogin) {
    btnToggleLogin.addEventListener('click', () => {
      registerView.style.display = 'none';
      loginView.style.display = 'block';
    });
  }

  // Sidebar Mobile Toggle with Backdrop
  let sidebarBackdrop = document.querySelector('.sidebar-backdrop');
  if (!sidebarBackdrop) {
    sidebarBackdrop = document.createElement('div');
    sidebarBackdrop.className = 'sidebar-backdrop';
    document.body.appendChild(sidebarBackdrop);
  }

  function closeSidebar() {
    appSidebar.classList.remove('show');
    sidebarBackdrop.classList.remove('active');
  }

  if (btnSidebarToggle) {
    btnSidebarToggle.addEventListener('click', () => {
      const isOpen = appSidebar.classList.toggle('show');
      if (isOpen) {
        sidebarBackdrop.classList.add('active');
      } else {
        sidebarBackdrop.classList.remove('active');
      }
    });
  }

  sidebarBackdrop.addEventListener('click', closeSidebar);

  // Sidebar Nav Item Click Handler
  navItems.forEach(item => {
    item.addEventListener('click', () => {
      navItems.forEach(i => i.classList.remove('active'));
      item.classList.add('active');
      if (window.innerWidth <= 768) {
        closeSidebar();
      }
      
      const targetText = item.textContent.trim();
      if (pageTitleHeading) {
        pageTitleHeading.textContent = targetText;
      }
    });
  });

  // Handle Admin Account Registration Form
  if (formRegisterAdmin) {
    formRegisterAdmin.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('regName').value.trim();
      const email = document.getElementById('regEmail').value.trim();
      const password = document.getElementById('regPassword').value;
      const confirmPassword = document.getElementById('regConfirmPassword').value;

      try {
        const res = await AuthAPI.register(name, email, password, confirmPassword);
        if (res.success) {
          localStorage.setItem('smart_parking_token', res.token);
          localStorage.setItem('smart_parking_admin', JSON.stringify(res.admin));
          showToast('Account created successfully! Welcome to Smart Parking Portal.', 'success');
          formRegisterAdmin.reset();
          checkSession();
        }
      } catch (err) {
        showToast(err.message || 'Registration failed.', 'error');
      }
    });
  }

  // Handle Admin Login Form
  if (formLogin) {
    formLogin.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('loginEmail').value.trim();
      const password = document.getElementById('loginPassword').value.trim();

      try {
        const res = await AuthAPI.login(email, password);
        if (res.success) {
          localStorage.setItem('smart_parking_token', res.token);
          localStorage.setItem('smart_parking_admin', JSON.stringify(res.admin));
          showToast('Login successful! Welcome back.', 'success');
          checkSession();
        }
      } catch (err) {
        showToast(err.message || 'Login failed', 'error');
      }
    });
  }

  // Handle Logout (Top Navbar & Sidebar)
  const performLogout = () => {
    localStorage.removeItem('smart_parking_admin');
    localStorage.removeItem('smart_parking_token');
    showToast('Logged out successfully.', 'info');
    checkSession();
  };

  if (btnLogout) btnLogout.addEventListener('click', performLogout);
  if (btnLogoutSidebar) btnLogoutSidebar.addEventListener('click', performLogout);

  // Load All Dashboard Data
  async function loadDashboardData() {
    await Promise.all([
      loadStats(),
      loadSlots(),
      loadVehicles(),
      loadRecords()
    ]);
  }

  // Refresh Button
  if (btnRefreshSlots) {
    btnRefreshSlots.addEventListener('click', () => {
      loadDashboardData();
      showToast('Dashboard data refreshed.', 'info');
    });
  }

  // 1. Fetch & Render Stats Cards
  async function loadStats() {
    try {
      const res = await DashboardAPI.getStats();
      if (res.success) {
        const { stats } = res;
        statTotalSlots.textContent = stats.total_slots;
        statAvailableSlots.textContent = stats.available_slots;
        statOccupiedSlots.textContent = stats.occupied_slots;
        statTotalVehicles.textContent = stats.total_vehicles;
      }
    } catch (err) {
      console.error('Stats load error:', err);
    }
  }

  let cachedSlots = [];
  let cachedVehicles = [];

  // 2. Fetch & Render Parking Slots Visual Grid
  async function loadSlots() {
    try {
      const res = await SlotAPI.getAll();
      if (res.success) {
        cachedSlots = res.slots || [];
        renderSlotsGrid(cachedSlots);
        updateCompatibleSlots(entryVehicleSelect.value);
      }
    } catch (err) {
      showToast('Error loading slots: ' + err.message, 'error');
    }
  }

  let currentAdminCancelRecordId = null;

  function renderSlotsGrid(slots) {
    slotsContainer.innerHTML = '';
    if (slots.length === 0) {
      slotsContainer.innerHTML = '<p class="text-muted">No parking slots found. Create one using the side form!</p>';
      return;
    }

    slots.forEach(slot => {
      const box = document.createElement('div');
      const statusLower = slot.status.toLowerCase();
      box.className = `slot-card ${statusLower}`;
      
      const iconClass = slot.slot_type === 'Two Wheeler' ? 'fa-motorcycle' : 'fa-car';
      let badgeClass = 'badge-available';
      if (slot.status === 'RESERVED' || slot.status === 'OCCUPIED') {
        badgeClass = 'badge-occupied';
      }

      box.innerHTML = `
        <i class="fa-solid ${iconClass} slot-icon"></i>
        <div class="slot-name">${slot.slot_number}</div>
        <div class="slot-category">${slot.slot_type}</div>
        <span class="status-badge ${badgeClass}" style="${slot.status === 'RESERVED' ? 'background: #f59e0b; color: white;' : ''}">${slot.status}</span>
        
        <div style="display: flex; gap: 0.35rem; width: 100%; margin-top: 0.6rem; flex-wrap: wrap;">
          <button class="btn btn-outline btn-sm btn-admin-qr" style="flex: 1; font-size: 0.72rem; padding: 0.25rem 0.4rem;" title="View Slot QR Code">
            <i class="fa-solid fa-qrcode"></i> View QR
          </button>
          ${slot.status === 'RESERVED' ? `
            <button class="btn btn-outline btn-sm btn-admin-details" style="flex: 1; font-size: 0.72rem; padding: 0.25rem 0.4rem; border-color: #f59e0b; color: #d97706; font-weight: 700;">
              <i class="fa-solid fa-eye"></i> Details
            </button>
            <button class="btn btn-danger btn-sm btn-admin-cancel" style="font-size: 0.72rem; padding: 0.25rem 0.4rem;" title="Cancel Reservation">
              <i class="fa-solid fa-ban"></i> Cancel
            </button>
          ` : ''}
          ${slot.status === 'OCCUPIED' ? `
            <button class="btn btn-danger btn-sm btn-admin-exit" style="width: 100%; font-size: 0.72rem; padding: 0.25rem 0.4rem; margin-top: 0.2rem;">
              <i class="fa-solid fa-right-from-bracket"></i> Exit Parking
            </button>
          ` : ''}
        </div>
      `;

      // Event listener for QR view
      const qrBtn = box.querySelector('.btn-admin-qr');
      if (qrBtn) {
        qrBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openAdminQrModal(slot);
        });
      }

      // Event listener for Reserved Details
      const detailsBtn = box.querySelector('.btn-admin-details');
      if (detailsBtn) {
        detailsBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openReservationModal(slot);
        });
      }

      // Event listener for Admin Reservation Cancel
      const cancelBtn = box.querySelector('.btn-admin-cancel');
      if (cancelBtn) {
        cancelBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openAdminCancelModal(slot);
        });
      }

      // Event listener for Exit
      const exitBtn = box.querySelector('.btn-admin-exit');
      if (exitBtn) {
        exitBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          promptCheckoutBySlotId(slot.id, slot.slot_number);
        });
      }

      // Click card background fallback
      box.addEventListener('click', () => {
        if (slot.status === 'AVAILABLE') {
          const selectedVeh = cachedVehicles.find(v => v.id == entryVehicleSelect.value);
          if (selectedVeh) {
            const requiredSlotType = selectedVeh.vehicle_type === 'Bike' ? 'Two Wheeler' : 'Four Wheeler';
            if (slot.slot_type !== requiredSlotType) {
              showToast(`Slot "${slot.slot_number}" is a ${slot.slot_type} slot, which is incompatible with selected ${selectedVeh.vehicle_type}.`, 'error');
              return;
            }
          }
          entrySlotSelect.value = slot.id;
          showToast(`Selected available slot "${slot.slot_number}" in the Entry Form.`, 'info');
          const entrySection = document.getElementById('section-entry');
          if (entrySection) entrySection.scrollIntoView({ behavior: 'smooth' });
        }
      });

      slotsContainer.appendChild(box);
    });
  }

  async function openAdminQrModal(slot) {
    const adminQrModal = document.getElementById('adminQrModal');
    const adminQrSlotTitle = document.getElementById('adminQrSlotTitle');
    const adminQrImage = document.getElementById('adminQrImage');
    const adminQrTokenLabel = document.getElementById('adminQrTokenLabel');
    const btnDownloadAdminQr = document.getElementById('btnDownloadAdminQr');

    if (!adminQrModal) return;

    const qrTokenStr = slot.qr_code || `QR-PARK-${slot.slot_number}`;
    if (adminQrSlotTitle) adminQrSlotTitle.textContent = `Slot ${slot.slot_number} (${slot.slot_type})`;
    if (adminQrTokenLabel) adminQrTokenLabel.textContent = qrTokenStr;

    try {
      const res = await ParkingAPI.getQrCode(qrTokenStr);
      if (res.success && res.dataUrl) {
        if (adminQrImage) adminQrImage.src = res.dataUrl;
        if (btnDownloadAdminQr) {
          btnDownloadAdminQr.href = res.dataUrl;
          btnDownloadAdminQr.download = `Slot_${slot.slot_number}_QR.png`;
        }
      }
    } catch (err) {
      console.error('Admin QR fetch error:', err);
    }

    adminQrModal.classList.add('active');
  }

  function openAdminCancelModal(slot) {
    const adminCancelModal = document.getElementById('adminCancelModal');
    const adminCancelSlot = document.getElementById('adminCancelSlot');
    const adminCancelClient = document.getElementById('adminCancelClient');
    const adminCancelVeh = document.getElementById('adminCancelVeh');

    if (!adminCancelModal) return;

    currentAdminCancelRecordId = slot.active_record_id;
    if (adminCancelSlot) adminCancelSlot.textContent = slot.slot_number;
    if (adminCancelClient) adminCancelClient.textContent = slot.client_name || 'Client';
    if (adminCancelVeh) adminCancelVeh.textContent = slot.vehicle_number || 'N/A';

    adminCancelModal.classList.add('active');
  }

  // Admin QR Modal Close Handlers
  const btnCloseAdminQrModal = document.getElementById('btnCloseAdminQrModal');
  const btnCloseAdminQrModalBtn = document.getElementById('btnCloseAdminQrModalBtn');
  if (btnCloseAdminQrModal) btnCloseAdminQrModal.addEventListener('click', () => document.getElementById('adminQrModal').classList.remove('active'));
  if (btnCloseAdminQrModalBtn) btnCloseAdminQrModalBtn.addEventListener('click', () => document.getElementById('adminQrModal').classList.remove('active'));

  // Admin Cancel Modal Close Handlers
  const btnCloseAdminCancelModal = document.getElementById('btnCloseAdminCancelModal');
  const btnDismissAdminCancel = document.getElementById('btnDismissAdminCancel');
  const btnConfirmAdminCancel = document.getElementById('btnConfirmAdminCancel');

  if (btnCloseAdminCancelModal) btnCloseAdminCancelModal.addEventListener('click', () => document.getElementById('adminCancelModal').classList.remove('active'));
  if (btnDismissAdminCancel) btnDismissAdminCancel.addEventListener('click', () => document.getElementById('adminCancelModal').classList.remove('active'));

  if (btnConfirmAdminCancel) {
    btnConfirmAdminCancel.addEventListener('click', async () => {
      if (!currentAdminCancelRecordId) return;

      try {
        const res = await ParkingAPI.cancelReservation(currentAdminCancelRecordId);
        if (res.success) {
          showToast(res.message, 'success');
          document.getElementById('adminCancelModal').classList.remove('active');
          currentAdminCancelRecordId = null;
          loadDashboardData();
        }
      } catch (err) {
        showToast(err.message || 'Failed to cancel reservation.', 'error');
      }
    });
  }

  function openReservationModal(slot) {
    const reservationDetailsModal = document.getElementById('reservationDetailsModal');
    const reservationDetailsContent = document.getElementById('reservationDetailsContent');

    if (!reservationDetailsModal || !reservationDetailsContent) return;

    const resTimeStr = slot.reservation_time ? toISTString(new Date(slot.reservation_time)) : 'N/A';

    reservationDetailsContent.innerHTML = `
      <div style="background: var(--bg-app); padding: 1.15rem; border-radius: 8px; border: 1px solid var(--border-color); line-height: 1.8;">
        <p style="font-size: 1.1rem; border-bottom: 1px solid var(--border-color); padding-bottom: 0.5rem; margin-bottom: 0.75rem;">
          <strong>PARKING SLOT:</strong> <span style="color: var(--primary); font-weight: 800;">${slot.slot_number}</span>
        </p>
        <p><strong>Status:</strong> <span class="badge" style="background: #f59e0b; color: white; padding: 0.25rem 0.65rem; border-radius: 99px; font-weight: 800;">RESERVED</span></p>
        <p><strong>Client Name:</strong> <span style="font-weight: 700; color: var(--text-main);">${slot.client_name || 'N/A'}</span></p>
        <p><strong>Client Email:</strong> ${slot.client_email || 'N/A'}</p>
        <p><strong>Vehicle Number:</strong> <span style="font-family: monospace; font-size: 1.05rem; font-weight: 800; color: var(--primary);">${slot.vehicle_number || 'N/A'}</span></p>
        <p><strong>Vehicle Type:</strong> ${slot.vehicle_type || 'Four Wheeler'}</p>
        <p><strong>Reserved At:</strong> ${resTimeStr}</p>
        <p><strong>Reservation Status:</strong> <strong class="text-success">ACTIVE</strong></p>
      </div>
    `;

    reservationDetailsModal.classList.add('active');
  }

  function updateCompatibleSlots(selectedVehicleId) {
    const selectedVeh = cachedVehicles.find(v => v.id == selectedVehicleId);
    let filteredSlots = cachedSlots.filter(s => s.status === 'AVAILABLE');

    if (selectedVeh) {
      const requiredSlotType = selectedVeh.vehicle_type === 'Bike' ? 'Two Wheeler' : 'Four Wheeler';
      filteredSlots = filteredSlots.filter(s => s.slot_type === requiredSlotType);
    }

    const previousSelectedSlotId = entrySlotSelect.value;
    entrySlotSelect.innerHTML = '<option value="">-- Choose Available Slot --</option>';
    filteredSlots.forEach(s => {
      const opt = document.createElement('option');
      opt.value = s.id;
      opt.textContent = `${s.slot_number} (${s.slot_type})`;
      entrySlotSelect.appendChild(opt);
    });

    if (previousSelectedSlotId && filteredSlots.some(s => s.id == previousSelectedSlotId)) {
      entrySlotSelect.value = previousSelectedSlotId;
    } else {
      entrySlotSelect.value = '';
    }
  }

  function populateSlotDropdown(slots) {
    updateCompatibleSlots(entryVehicleSelect.value);
  }

  if (entryVehicleSelect) {
    entryVehicleSelect.addEventListener('change', () => {
      updateCompatibleSlots(entryVehicleSelect.value);
    });
  }

  // 3. Fetch & Populate Registered Vehicles Dropdown
  async function loadVehicles() {
    try {
      const res = await VehicleAPI.getAll();
      if (res.success) {
        cachedVehicles = res.vehicles || [];
        const previousVehicleId = entryVehicleSelect.value;
        entryVehicleSelect.innerHTML = '<option value="">-- Choose Vehicle --</option>';
        cachedVehicles.forEach(v => {
          const opt = document.createElement('option');
          opt.value = v.id;
          opt.textContent = `${v.vehicle_number} - ${v.owner_name} (${v.vehicle_type})`;
          entryVehicleSelect.appendChild(opt);
        });
        if (previousVehicleId && cachedVehicles.some(v => v.id == previousVehicleId)) {
          entryVehicleSelect.value = previousVehicleId;
        }
        updateCompatibleSlots(entryVehicleSelect.value);
      }
    } catch (err) {
      console.error('Vehicles load error:', err);
    }
  }

  // 4. Fetch & Render Parking Records Table
  async function loadRecords() {
    try {
      const res = await ParkingAPI.getRecords();
      if (res.success) {
        cachedRecords = res.records || [];
        applyRecordsFilterAndRender();
      }
    } catch (err) {
      console.error('Records load error:', err);
    }
  }

  function applyRecordsFilterAndRender() {
    const query = inputSearchRecords ? inputSearchRecords.value.trim().toLowerCase() : '';
    let filtered = cachedRecords;

    if (query) {
      filtered = cachedRecords.filter(rec => {
        const vehNum = (rec.vehicle_number || '').toLowerCase();
        const slotNum = (rec.slot_number || '').toLowerCase();
        const owner = (rec.owner_name || '').toLowerCase();
        const idStr = String(rec.id);
        return vehNum.includes(query) || slotNum.includes(query) || owner.includes(query) || idStr === query || `#${idStr}` === query;
      });

      if (searchRecordCountBadge) {
        searchRecordCountBadge.textContent = `${filtered.length} found`;
        searchRecordCountBadge.style.display = 'inline-block';
      }
    } else {
      if (searchRecordCountBadge) {
        searchRecordCountBadge.style.display = 'none';
      }
    }

    renderRecordsTable(filtered);
  }

  if (inputSearchRecords) {
    inputSearchRecords.addEventListener('input', () => {
      applyRecordsFilterAndRender();
    });
  }

  if (btnResetSearchRecords) {
    btnResetSearchRecords.addEventListener('click', () => {
      if (inputSearchRecords) inputSearchRecords.value = '';
      applyRecordsFilterAndRender();
      showToast('Search reset.', 'info');
    });
  }

  // ---- Duration / fee helpers (same pricing rule as the backend) ----
  // Rs.10 for every 2-hour block or part thereof
  function calculateParkingFee(durationMinutes) {
    return Math.ceil(durationMinutes / 120) * 10;
  }

  // 30 -> "30 mins", 60 -> "1 hr", 90 -> "1 hr 30 mins", 120 -> "2 hrs"
  function formatDuration(minutes) {
    if (minutes === null || minutes === undefined || minutes === '') return '--';
    const total = Math.round(Number(minutes));
    if (!Number.isFinite(total) || total < 0) return '--';
    const hrs = Math.floor(total / 60);
    const mins = total % 60;
    const hrPart = hrs > 0 ? `${hrs} ${hrs === 1 ? 'hr' : 'hrs'}` : '';
    const minPart = mins > 0 ? `${mins} ${mins === 1 ? 'min' : 'mins'}` : '';
    return [hrPart, minPart].filter(Boolean).join(' ') || '0 mins';
  }

  // Returns a valid Date or null (NULL / invalid / epoch-zero timestamps are rejected)
  function parseEntryTime(value) {
    if (value === null || value === undefined || value === '') return null;
    const d = new Date(value);
    if (Number.isNaN(d.getTime()) || d.getFullYear() < 2000) return null;
    return d;
  }

  // Format a Date as IST for display (consistent regardless of browser/OS locale)
  const IST_LOCALE_OPTS = { timeZone: 'Asia/Kolkata' };
  function toISTString(date) {
    if (!date) return '--';
    return date.toLocaleString('en-IN', IST_LOCALE_OPTS);
  }

  function renderRecordsTable(records) {
    recordsTableBody.innerHTML = '';
    if (!records || records.length === 0) {
      recordsTableBody.innerHTML = '<tr><td colspan="10" class="text-muted" style="text-align: center; padding: 1.5rem;">No parking activity records found.</td></tr>';
      return;
    }

    records.forEach(rec => {
      const tr = document.createElement('tr');
      const parsedEntry = parseEntryTime(rec.entry_time);
      const entryTimeStr = parsedEntry ? toISTString(parsedEntry) : '--';
      const exitTimeStr = rec.exit_time ? toISTString(new Date(rec.exit_time)) : '--';
      const durationStr = rec.status === 'PARKED' ? 'In Progress' : (rec.status === 'RESERVED' ? 'Reserved' : formatDuration(rec.duration_minutes));
      const feeStr = (rec.parking_fee !== null && rec.parking_fee !== undefined) ? `₹${parseFloat(rec.parking_fee).toFixed(2)}` : '--';
      
      let statusBadge = '<span class="badge badge-completed">COMPLETED</span>';
      if (rec.status === 'PARKED') {
        statusBadge = '<span class="badge badge-parked">PARKED</span>';
      } else if (rec.status === 'RESERVED') {
        statusBadge = '<span class="badge" style="background: #fef3c7; color: #b45309; border: 1px solid #fde68a;">RESERVED</span>';
      } else if (rec.status === 'CANCELLED') {
        statusBadge = '<span class="badge" style="background: #fee2e2; color: #b91c1c; border: 1px solid #fca5a5;">CANCELLED</span>';
      } else if (rec.status === 'EXPIRED') {
        statusBadge = '<span class="badge" style="background: #f3f4f6; color: #4b5563; border: 1px solid #e5e7eb;">EXPIRED</span>';
      }

      let actionButtons = '';
      if (rec.status === 'PARKED') {
        actionButtons = `<button class="btn btn-outline btn-sm btn-checkout" data-id="${rec.id}" style="border-color: var(--danger-border); color: var(--danger-text); padding: 0.25rem 0.6rem; font-size: 0.78rem;">Exit</button>`;
      } else if (rec.status === 'RESERVED') {
        actionButtons = `<span class="text-muted" style="font-size: 0.78rem;">Active</span>`;
      } else {
        actionButtons = `
          <button class="btn btn-outline btn-sm btn-delete-record" data-id="${rec.id}" data-veh="${rec.vehicle_number || ''}" data-slot="${rec.slot_number || ''}" data-status="${rec.status}" style="border-color: #fca5a5; color: #dc2626; padding: 0.25rem 0.6rem; font-size: 0.78rem;" title="Delete Record">
            <i class="fa-solid fa-trash-can"></i> Delete
          </button>
        `;
      }

      tr.innerHTML = `
        <td><strong>#${rec.id}</strong></td>
        <td><strong style="color: var(--primary);">${rec.vehicle_number}</strong> (${rec.vehicle_type || 'N/A'})</td>
        <td>${rec.owner_name || 'N/A'}</td>
        <td><strong>${rec.slot_number}</strong></td>
        <td>${entryTimeStr}</td>
        <td>${exitTimeStr}</td>
        <td>${durationStr}</td>
        <td><strong>${feeStr}</strong></td>
        <td>${statusBadge}</td>
        <td style="text-align: center; white-space: nowrap;">
          ${actionButtons}
        </td>
      `;

      recordsTableBody.appendChild(tr);
    });

    // Attach click events to Exit action buttons in table
    document.querySelectorAll('.btn-checkout').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const recordId = parseInt(e.currentTarget.dataset.id || e.target.dataset.id);
        openCheckoutModal(recordId);
      });
    });

    // Attach click events to Delete action buttons in table
    document.querySelectorAll('.btn-delete-record').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const b = e.currentTarget;
        const id = parseInt(b.dataset.id);
        const veh = b.dataset.veh;
        const slot = b.dataset.slot;
        const status = b.dataset.status;
        openAdminDeleteRecordModal(id, veh, slot, status);
      });
    });
  }

  function openAdminDeleteRecordModal(recordId, vehicleNumber, slotNumber, status) {
    if (!adminDeleteRecordModal) return;
    currentAdminDeleteRecordId = recordId;

    if (adminDeleteRecordIdLabel) adminDeleteRecordIdLabel.textContent = `#${recordId}`;
    if (adminDeleteVehicleNumber) adminDeleteVehicleNumber.textContent = vehicleNumber || '--';
    if (adminDeleteSlotNumber) adminDeleteSlotNumber.textContent = slotNumber || '--';
    if (adminDeleteRecordStatus) {
      adminDeleteRecordStatus.textContent = status || '--';
      adminDeleteRecordStatus.className = 'badge ' + (status === 'COMPLETED' ? 'badge-completed' : '');
    }

    adminDeleteRecordModal.classList.add('active');
  }

  const closeAdminDeleteRecordModal = () => {
    if (adminDeleteRecordModal) adminDeleteRecordModal.classList.remove('active');
    currentAdminDeleteRecordId = null;
  };

  if (btnCloseAdminDeleteRecordModal) btnCloseAdminDeleteRecordModal.addEventListener('click', closeAdminDeleteRecordModal);
  if (btnDismissAdminDeleteRecord) btnDismissAdminDeleteRecord.addEventListener('click', closeAdminDeleteRecordModal);

  if (btnConfirmAdminDeleteRecord) {
    btnConfirmAdminDeleteRecord.addEventListener('click', async () => {
      if (!currentAdminDeleteRecordId) return;

      try {
        const res = await ParkingAPI.deleteRecord(currentAdminDeleteRecordId);
        if (res.success) {
          showToast(res.message || 'Parking record deleted successfully.', 'success');
          closeAdminDeleteRecordModal();
          await loadDashboardData();
        }
      } catch (err) {
        showToast(err.message || 'Failed to delete parking record.', 'error');
      }
    });
  }

  // Handle Form 1: Vehicle Registration
  if (formRegisterVehicle) {
    formRegisterVehicle.addEventListener('submit', async (e) => {
      e.preventDefault();
      const vehicle_number = document.getElementById('regVehicleNumber').value;
      const vehicle_type = document.getElementById('regVehicleType').value;
      const owner_name = document.getElementById('regOwnerName').value;
      const owner_contact = document.getElementById('regOwnerContact').value;

      try {
        const res = await VehicleAPI.register({ vehicle_number, vehicle_type, owner_name, owner_contact });
        if (res.success) {
          showToast(`Vehicle "${res.vehicle.vehicle_number}" registered successfully!`, 'success');
          formRegisterVehicle.reset();
          loadVehicles();
          loadStats();
        }
      } catch (err) {
        showToast(err.message || 'Registration failed.', 'error');
      }
    });
  }

  // Handle Form 2: Vehicle Entry
  if (formParkingEntry) {
    formParkingEntry.addEventListener('submit', async (e) => {
      e.preventDefault();
      const vehicle_id = entryVehicleSelect.value;
      const slot_id = entrySlotSelect.value;

      if (!vehicle_id || !slot_id) {
        showToast('Please select both a vehicle and an available slot.', 'error');
        return;
      }

      const selectedVeh = cachedVehicles.find(v => v.id == vehicle_id);
      const selectedSlot = cachedSlots.find(s => s.id == slot_id);
      if (selectedVeh && selectedSlot) {
        const isCompatible =
          (selectedVeh.vehicle_type === 'Bike' && selectedSlot.slot_type === 'Two Wheeler') ||
          (selectedVeh.vehicle_type === 'Car' && selectedSlot.slot_type === 'Four Wheeler');
        if (!isCompatible) {
          const requiredSlotType = selectedVeh.vehicle_type === 'Bike' ? 'Two Wheeler' : 'Four Wheeler';
          showToast(`Incompatible slot type: ${selectedVeh.vehicle_type} requires a ${requiredSlotType} slot.`, 'error');
          return;
        }
      }

      try {
        const res = await ParkingAPI.entry(vehicle_id, slot_id);
        if (res.success) {
          showToast(res.message, 'success');
          formParkingEntry.reset();
          loadDashboardData();
        }
      } catch (err) {
        showToast(err.message || 'Parking entry failed.', 'error');
      }
    });
  }

  // Handle Form 3: Add Parking Slot
  if (formCreateSlot) {
    formCreateSlot.addEventListener('submit', async (e) => {
      e.preventDefault();
      const slot_number = document.getElementById('newSlotNumber').value;
      const slot_type = document.getElementById('newSlotType').value;

      try {
        const res = await SlotAPI.create({ slot_number, slot_type });
        if (res.success) {
          showToast(`Slot "${res.slot.slot_number}" created successfully!`, 'success');
          formCreateSlot.reset();
          loadSlots();
          loadStats();
        }
      } catch (err) {
        showToast(err.message || 'Failed to create slot.', 'error');
      }
    });
  }

  // Checkout Helper by Slot ID click
  async function promptCheckoutBySlotId(slotId, slotNumber) {
    try {
      const res = await ParkingAPI.getRecords();
      if (res.success) {
        const activeRecord = res.records.find(r => r.slot_id === slotId && r.status === 'PARKED');
        if (activeRecord) {
          openCheckoutModal(activeRecord.id);
        } else {
          showToast(`No active parking record found for slot "${slotNumber}".`, 'info');
        }
      }
    } catch (err) {
      showToast('Error looking up slot details.', 'error');
    }
  }

  // Open Checkout Modal Dialog
  async function openCheckoutModal(recordId) {
    currentPendingExitRecordId = recordId;
    
    try {
      const res = await ParkingAPI.getRecords();
      const record = res.records.find(r => r.id === recordId);

      if (!record) return;

      const entryTime = parseEntryTime(record.entry_time);
      const currentTime = new Date();
      const entryValid = entryTime !== null &&
        entryTime.getTime() <= currentTime.getTime() + 5 * 60 * 1000;

      // Missing/invalid entry time is never treated as 1970: show it clearly and use the minimum charge
      let estMinutes = 1;
      if (entryValid) {
        estMinutes = Math.max(1, Math.ceil((currentTime.getTime() - entryTime.getTime()) / (1000 * 60)));
      }
      const estFee = calculateParkingFee(estMinutes);
      const entryTimeLabel = entryTime ? toISTString(entryTime) : 'Not recorded';
      const durationLabel = entryValid
        ? formatDuration(estMinutes)
        : 'Unavailable (entry time not recorded)';

      exitReceiptDetails.innerHTML = `
        <div style="background: var(--bg-app); padding: 1rem; border-radius: 8px; border: 1px solid var(--border-color); line-height: 1.8;">
          <p><strong>Vehicle Number:</strong> <span style="color: var(--primary); font-size: 1.05rem; font-weight: 700;">${record.vehicle_number}</span></p>
          <p><strong>Owner Name:</strong> ${record.owner_name} (${record.owner_contact})</p>
          <p><strong>Parking Slot:</strong> ${record.slot_number} (${record.slot_type})</p>
          <p><strong>Entry Time:</strong> ${entryTimeLabel}</p>
          <p><strong>Estimated Duration:</strong> ${durationLabel}</p>
          <hr style="border: 0; border-top: 1px solid var(--border-color); margin: 0.75rem 0;">
          <p style="font-size: 1.15rem;"><strong>Total Estimated Parking Fee:</strong> <span class="text-success" style="font-weight: 700;">₹${estFee.toFixed(2)}</span></p>
        </div>
      `;

      exitModalOverlay.classList.add('active');
    } catch (err) {
      showToast('Error opening checkout modal.', 'error');
    }
  }

  // Close Exit Modal
  if (btnCloseExitModal) {
    btnCloseExitModal.addEventListener('click', () => {
      exitModalOverlay.classList.remove('active');
      currentPendingExitRecordId = null;
    });
  }

  // Close Reservation Details Modal
  const btnCloseReservationModal = document.getElementById('btnCloseReservationModal');
  const btnCloseReservationModalBtn = document.getElementById('btnCloseReservationModalBtn');
  if (btnCloseReservationModal) {
    btnCloseReservationModal.addEventListener('click', () => {
      document.getElementById('reservationDetailsModal').classList.remove('active');
    });
  }
  if (btnCloseReservationModalBtn) {
    btnCloseReservationModalBtn.addEventListener('click', () => {
      document.getElementById('reservationDetailsModal').classList.remove('active');
    });
  }

  // Confirm Exit Button
  if (btnConfirmExit) {
    btnConfirmExit.addEventListener('click', async () => {
      if (!currentPendingExitRecordId) return;

      try {
        const res = await ParkingAPI.exit(currentPendingExitRecordId);
        if (res.success) {
          showToast(res.message, 'success');
          exitModalOverlay.classList.remove('active');
          currentPendingExitRecordId = null;
          loadDashboardData();
        }
      } catch (err) {
        showToast(err.message || 'Failed to process exit.', 'error');
      }
    });
  }

  // Helper Toast Notification
  function showToast(message, type = 'info') {
    const toastContainer = document.getElementById('toastContainer');
    if (!toastContainer) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    let iconClass = 'fa-circle-info';
    if (type === 'success') iconClass = 'fa-circle-check';
    if (type === 'error') iconClass = 'fa-circle-xmark';

    toast.innerHTML = `
      <i class="fa-solid ${iconClass}"></i>
      <span>${message}</span>
    `;

    toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.25s ease';
      setTimeout(() => toast.remove(), 250);
    }, 4000);
  }
});
