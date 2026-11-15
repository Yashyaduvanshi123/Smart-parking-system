// Smart Parking System - Intuitive Customer UI Logic (Vanilla JS)

document.addEventListener('DOMContentLoaded', () => {
  // Navigation & View Elements
  const navLinks = document.querySelectorAll('.nav-link');
  const mobileNavItems = document.querySelectorAll('.mobile-nav-item');
  const pageViews = document.querySelectorAll('.page-view');
  const pageTitle = document.getElementById('pageTitle');
  const clientSidebar = document.getElementById('clientSidebar');
  const btnSidebarToggle = document.getElementById('btnSidebarToggle');

  // Header / Auth State Elements
  const loggedOutActions = document.getElementById('loggedOutActions');
  const loggedInActions = document.getElementById('loggedInActions');
  const headerUserName = document.getElementById('headerUserName');
  const sidebarUserCard = document.getElementById('sidebarUserCard');
  const sidebarUserName = document.getElementById('sidebarUserName');
  const sidebarUserEmail = document.getElementById('sidebarUserEmail');
  const userAvatarLetter = document.getElementById('userAvatarLetter');
  const profileBigAvatar = document.getElementById('profileBigAvatar');

  // Header & Home Controls
  const btnHeaderLogin = document.getElementById('btnHeaderLogin');
  const btnHeaderRegister = document.getElementById('btnHeaderRegister');
  const btnHeaderLogout = document.getElementById('btnHeaderLogout');
  const btnLogoutSidebar = document.getElementById('btnLogoutSidebar');
  const btnProfileLogout = document.getElementById('btnProfileLogout');
  const btnHomeFindParkingCTA = document.getElementById('btnHomeFindParkingCTA');

  // Auth Modal Elements
  const clientAuthModal = document.getElementById('clientAuthModal');
  const btnCloseAuthModal = document.getElementById('btnCloseAuthModal');
  const clientLoginSubView = document.getElementById('clientLoginSubView');
  const clientRegisterSubView = document.getElementById('clientRegisterSubView');
  const btnSwitchToRegister = document.getElementById('btnSwitchToRegister');
  const btnSwitchToLogin = document.getElementById('btnSwitchToLogin');
  const formClientLogin = document.getElementById('formClientLogin');
  const formClientRegister = document.getElementById('formClientRegister');

  // Booking Modal Elements
  const bookingModal = document.getElementById('bookingModal');
  const btnCloseBookingModal = document.getElementById('btnCloseBookingModal');
  const bookingModalSlotNum = document.getElementById('bookingModalSlotNum');
  const modalSlotLabel = document.getElementById('modalSlotLabel');
  const modalBookingSlotId = document.getElementById('modalBookingSlotId');
  const modalSelectVehicle = document.getElementById('modalSelectVehicle');
  const formModalBooking = document.getElementById('formModalBooking');

  // Start Parking Arrival Modal Elements
  const startParkingModal = document.getElementById('startParkingModal');
  const btnCloseStartParkingModal = document.getElementById('btnCloseStartParkingModal');
  const btnDismissStartModal = document.getElementById('btnDismissStartModal');
  const btnConfirmStartParking = document.getElementById('btnConfirmStartParking');
  const startModalSlotNum = document.getElementById('startModalSlotNum');
  const startModalVehNum = document.getElementById('startModalVehNum');

  // Cancel Confirmation Modal Elements
  const cancelModal = document.getElementById('cancelModal');
  const btnCloseCancelModal = document.getElementById('btnCloseCancelModal');
  const btnDismissCancelModal = document.getElementById('btnDismissCancelModal');
  const btnConfirmCancelBooking = document.getElementById('btnConfirmCancelBooking');
  const cancelModalSlot = document.getElementById('cancelModalSlot');

  // Add Vehicle Modal Elements
  const addVehicleModal = document.getElementById('addVehicleModal');
  const btnOpenAddVehicleModal = document.getElementById('btnOpenAddVehicleModal');
  const btnCloseAddVehModal = document.getElementById('btnCloseAddVehModal');
  const formModalAddVehicle = document.getElementById('formModalAddVehicle');

  // Exit Receipt Modal Elements
  const clientExitModal = document.getElementById('clientExitModal');
  const btnCloseExitModal = document.getElementById('btnCloseExitModal');
  const exitReceiptContainer = document.getElementById('exitReceiptContainer');
  const btnConfirmClientExit = document.getElementById('btnConfirmClientExit');

  // Dashboard & Containers
  const dashWelcomeName = document.getElementById('dashWelcomeName');
  const dashStatAvailable = document.getElementById('dashStatAvailable');
  const dashStatReservations = document.getElementById('dashStatReservations');
  const dashStatActive = document.getElementById('dashStatActive');
  const dashStatVehicles = document.getElementById('dashStatVehicles');
  const dashActiveHighlightWrapper = document.getElementById('dashActiveHighlightWrapper');

  const findSlotsGrid = document.getElementById('findSlotsGrid');
  const myVehiclesGrid = document.getElementById('myVehiclesGrid');
  const activeParkingsContainer = document.getElementById('activeParkingsContainer');
  const clientHistoryTableBody = document.getElementById('clientHistoryTableBody');
  const clientHistoryCardsMobile = document.getElementById('clientHistoryCardsMobile');

  const btnRefreshSlotsPage = document.getElementById('btnRefreshSlotsPage');
  const btnRefreshActive = document.getElementById('btnRefreshActive');
  const btnRefreshHistory = document.getElementById('btnRefreshHistory');

  // Profile View Elements
  const profileFullName = document.getElementById('profileFullName');
  const profileEmail = document.getElementById('profileEmail');

  let currentPendingStartRecordId = null;
  let currentPendingCancelRecordId = null;
  let currentPendingExitRecordId = null;
  let liveTimerIntervals = [];

  // Initialize Session & View
  checkClientSession();
  switchView('view-home');

  // Sidebar Toggle with Backdrop
  let sidebarBackdrop = document.querySelector('.sidebar-backdrop');
  if (!sidebarBackdrop) {
    sidebarBackdrop = document.createElement('div');
    sidebarBackdrop.className = 'sidebar-backdrop';
    document.body.appendChild(sidebarBackdrop);
  }

  function closeClientSidebar() {
    clientSidebar.classList.remove('show');
    sidebarBackdrop.classList.remove('active');
  }

  if (btnSidebarToggle) {
    btnSidebarToggle.addEventListener('click', () => {
      const isOpen = clientSidebar.classList.toggle('show');
      if (isOpen) {
        sidebarBackdrop.classList.add('active');
      } else {
        sidebarBackdrop.classList.remove('active');
      }
    });
  }

  sidebarBackdrop.addEventListener('click', closeClientSidebar);

  // Navigation Handlers
  navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const targetView = link.dataset.target;
      handleNavigation(targetView);
      if (window.innerWidth <= 992) closeClientSidebar();
    });
  });

  mobileNavItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const targetView = item.dataset.target;
      handleNavigation(targetView);
    });
  });

  function handleNavigation(targetView) {
    if (['view-slots', 'view-active', 'view-vehicles', 'view-history', 'view-profile'].includes(targetView)) {
      if (!isClientLoggedIn() && targetView !== 'view-slots') {
        openAuthModal('login');
        showClientToast('Please sign in to access customer features.', 'warning');
        return;
      }
    }
    switchView(targetView);
  }

  function switchView(viewId) {
    pageViews.forEach(v => v.classList.remove('active'));
    navLinks.forEach(l => l.classList.remove('active'));
    mobileNavItems.forEach(m => m.classList.remove('active'));

    const activeViewEl = document.getElementById(viewId);
    const activeNavLink = document.querySelector(`.nav-link[data-target="${viewId}"]`);
    const activeMobileNav = document.querySelector(`.mobile-nav-item[data-target="${viewId}"]`);

    if (activeViewEl) activeViewEl.classList.add('active');
    if (activeNavLink) activeNavLink.classList.add('active');
    if (activeMobileNav) activeMobileNav.classList.add('active');

    const titleMap = {
      'view-home': 'Home Dashboard',
      'view-slots': 'Find Parking Slots',
      'view-active': 'My Reservation & Parking',
      'view-vehicles': 'My Vehicles',
      'view-history': 'Parking History',
      'view-profile': 'My Profile'
    };
    if (pageTitle) pageTitle.textContent = titleMap[viewId] || 'Smart Parking';

    loadDataForView(viewId);
  }

  function loadDataForView(viewId) {
    // Clear running timer intervals
    liveTimerIntervals.forEach(id => clearInterval(id));
    liveTimerIntervals = [];

    if (viewId === 'view-home') loadDashboardViewData();
    else if (viewId === 'view-slots') loadFindSlotsViewData();
    else if (viewId === 'view-active') loadActiveParkingsViewData();
    else if (viewId === 'view-vehicles') loadVehiclesViewData();
    else if (viewId === 'view-history') loadHistoryViewData();
    else if (viewId === 'view-profile') loadProfileViewData();
  }

  function isClientLoggedIn() {
    const user = localStorage.getItem('smart_parking_client_user');
    const token = localStorage.getItem('smart_parking_client_token');
    return Boolean(user && token);
  }

  function checkClientSession() {
    const savedUser = localStorage.getItem('smart_parking_client_user');
    const savedToken = localStorage.getItem('smart_parking_client_token');

    if (savedUser && savedToken) {
      try {
        const user = JSON.parse(savedUser);
        const name = user.name || 'Client User';
        const email = user.email || 'user@example.com';
        const initial = name.charAt(0).toUpperCase();

        if (headerUserName) headerUserName.textContent = name;
        if (sidebarUserName) sidebarUserName.textContent = name;
        if (sidebarUserEmail) sidebarUserEmail.textContent = email;
        if (userAvatarLetter) userAvatarLetter.textContent = initial;
        if (profileBigAvatar) profileBigAvatar.textContent = initial;

        if (loggedOutActions) loggedOutActions.style.display = 'none';
        if (loggedInActions) loggedInActions.style.display = 'flex';
        if (sidebarUserCard) sidebarUserCard.style.display = 'block';

        ClientAuthAPI.getMe().catch(() => {});
      } catch (err) {
        performClientLogout();
      }
    } else {
      if (loggedOutActions) loggedOutActions.style.display = 'flex';
      if (loggedInActions) loggedInActions.style.display = 'none';
      if (sidebarUserCard) sidebarUserCard.style.display = 'none';
    }
  }

  function performClientLogout() {
    localStorage.removeItem('smart_parking_client_user');
    localStorage.removeItem('smart_parking_client_token');
    showClientToast('Logged out of customer account.', 'info');
    checkClientSession();
    switchView('view-home');
  }

  if (btnHeaderLogout) btnHeaderLogout.addEventListener('click', performClientLogout);
  if (btnLogoutSidebar) btnLogoutSidebar.addEventListener('click', performClientLogout);
  if (btnProfileLogout) btnProfileLogout.addEventListener('click', performClientLogout);

  if (btnHomeFindParkingCTA) btnHomeFindParkingCTA.addEventListener('click', () => switchView('view-slots'));

  // Auth Modal controls
  function openAuthModal(mode = 'login') {
    if (mode === 'login') {
      clientLoginSubView.style.display = 'block';
      clientRegisterSubView.style.display = 'none';
    } else {
      clientLoginSubView.style.display = 'none';
      clientRegisterSubView.style.display = 'block';
    }
    clientAuthModal.classList.add('active');
  }

  function closeAuthModal() {
    clientAuthModal.classList.remove('active');
  }

  if (btnHeaderLogin) btnHeaderLogin.addEventListener('click', () => openAuthModal('login'));
  if (btnHeaderRegister) btnHeaderRegister.addEventListener('click', () => openAuthModal('register'));
  if (btnCloseAuthModal) btnCloseAuthModal.addEventListener('click', closeAuthModal);
  if (btnSwitchToRegister) btnSwitchToRegister.addEventListener('click', () => openAuthModal('register'));
  if (btnSwitchToLogin) btnSwitchToLogin.addEventListener('click', () => openAuthModal('login'));

  // Handle Register Form Submit
  if (formClientRegister) {
    formClientRegister.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('clientRegName').value.trim();
      const email = document.getElementById('clientRegEmail').value.trim();
      const password = document.getElementById('clientRegPassword').value;
      const confirmPassword = document.getElementById('clientRegConfirmPassword').value;

      try {
        const res = await ClientAuthAPI.register(name, email, password, confirmPassword);
        if (res.success) {
          localStorage.setItem('smart_parking_client_token', res.token);
          localStorage.setItem('smart_parking_client_user', JSON.stringify(res.user));
          showClientToast('Registration successful! Welcome to Smart Parking.', 'success');
          closeAuthModal();
          checkClientSession();
          switchView('view-home');
        }
      } catch (err) {
        showClientToast(err.message || 'Registration failed.', 'error');
      }
    });
  }

  // Handle Login Form Submit
  if (formClientLogin) {
    formClientLogin.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('clientLoginEmail').value.trim();
      const password = document.getElementById('clientLoginPassword').value.trim();

      try {
        const res = await ClientAuthAPI.login(email, password);
        if (res.success) {
          localStorage.setItem('smart_parking_client_token', res.token);
          localStorage.setItem('smart_parking_client_user', JSON.stringify(res.user));
          showClientToast(`Welcome back, ${res.user.name}!`, 'success');
          closeAuthModal();
          checkClientSession();
          switchView('view-home');
        }
      } catch (err) {
        showClientToast(err.message || 'Login failed.', 'error');
      }
    });
  }

  // 1. DATA LOADER: DASHBOARD
  async function loadDashboardViewData() {
    try {
      const savedUser = isClientLoggedIn() ? JSON.parse(localStorage.getItem('smart_parking_client_user')) : null;
      if (dashWelcomeName) dashWelcomeName.textContent = savedUser ? savedUser.name : 'Customer';

      // Load Public Slots Summary
      const slotRes = await ClientSlotAPI.getPublicSlots();
      if (slotRes.success) {
        if (dashStatAvailable) dashStatAvailable.textContent = slotRes.stats.available_slots;
      }

      if (isClientLoggedIn()) {
        const profRes = await ClientAuthAPI.getMe();
        if (profRes.success) {
          if (dashStatVehicles) dashStatVehicles.textContent = profRes.stats.total_vehicles;
        }

        const activeRes = await ClientParkingAPI.getActive();
        if (activeRes.success) {
          const reservedCount = activeRes.records.filter(r => r.status === 'RESERVED').length;
          const parkedCount = activeRes.records.filter(r => r.status === 'PARKED').length;
          if (dashStatReservations) dashStatReservations.textContent = reservedCount;
          if (dashStatActive) dashStatActive.textContent = parkedCount;

          renderDashboardActiveHighlight(activeRes.records);
        }
      } else {
        if (dashStatReservations) dashStatReservations.textContent = '0';
        if (dashStatActive) dashStatActive.textContent = '0';
        if (dashStatVehicles) dashStatVehicles.textContent = '0';
      }
    } catch (err) {
      console.error('Dashboard error:', err);
    }
  }

  function renderDashboardActiveHighlight(records) {
    if (!dashActiveHighlightWrapper) return;
    dashActiveHighlightWrapper.innerHTML = '';
    if (records.length === 0) return;

    const record = records[0];
    const isReserved = record.status === 'RESERVED';

    const card = document.createElement('div');
    card.className = 'active-card';
    card.innerHTML = `
      <div class="active-card-header">
        <div style="display: flex; align-items: center; gap: 1rem;">
          <div class="active-slot-badge">
            <i class="fa-solid fa-square-parking"></i> ${record.slot_number}
          </div>
          <div>
            <div style="font-size: 0.85rem; font-weight: 800; color: ${isReserved ? 'var(--warning)' : 'var(--primary)'}; text-transform: uppercase;">
              ${isReserved ? 'Active Reservation' : 'Active Parking Session'}
            </div>
            <div style="font-size: 1.25rem; font-weight: 800; font-family: monospace;">
              ${record.vehicle_number} (${record.vehicle_type})
            </div>
          </div>
        </div>
        <div>
          <button class="btn ${isReserved ? 'btn-primary' : 'btn-danger'} btn-dash-active-cta">
            ${isReserved ? '<i class="fa-solid fa-qrcode"></i> Scan QR & Start' : '<i class="fa-solid fa-right-from-bracket"></i> Exit Parking'}
          </button>
        </div>
      </div>
      <p class="text-muted" style="font-size: 0.88rem; margin: 0;">
        ${isReserved ? 'Your parking timer has not started yet. Scan QR code at the parking area to start your parking session.' : 'Live parking timer active. Exit parking when you leave the slot.'}
      </p>
    `;

    card.querySelector('.btn-dash-active-cta').addEventListener('click', () => {
      switchView('view-active');
    });

    dashActiveHighlightWrapper.appendChild(card);
  }

  // 2. DATA LOADER: FIND PARKING SLOTS
  async function loadFindSlotsViewData() {
    try {
      const res = await ClientSlotAPI.getPublicSlots();
      if (res.success) {
        renderSlotsGridContainer(findSlotsGrid, res.slots);
      }
    } catch (err) {
      showClientToast('Error loading parking slots.', 'error');
    }
  }

  if (btnRefreshSlotsPage) {
    btnRefreshSlotsPage.addEventListener('click', () => {
      loadFindSlotsViewData();
      showClientToast('Refreshed parking slots.', 'info');
    });
  }

  function renderSlotsGridContainer(container, slots) {
    if (!container) return;
    container.innerHTML = '';

    if (slots.length === 0) {
      container.innerHTML = '<div class="empty-state-box"><i class="fa-solid fa-parking empty-icon"></i><p>No parking slots found.</p></div>';
      return;
    }

    slots.forEach(slot => {
      const card = document.createElement('div');
      const statusLower = slot.status.toLowerCase();
      card.className = `slot-card ${statusLower}`;

      const iconClass = slot.slot_type === 'Two Wheeler' ? 'fa-motorcycle' : 'fa-car';
      
      let badgeClass = 'available';
      if (slot.status === 'RESERVED') badgeClass = 'reserved';
      if (slot.status === 'OCCUPIED') badgeClass = 'occupied';

      card.innerHTML = `
        <i class="fa-solid ${iconClass}" style="font-size: 1.8rem; color: ${slot.status === 'AVAILABLE' ? 'var(--primary)' : slot.status === 'RESERVED' ? 'var(--warning)' : 'var(--danger)'};"></i>
        <div class="slot-number">${slot.slot_number}</div>
        <div class="slot-type-badge">${slot.slot_type}</div>
        <span class="status-badge ${badgeClass}"><i class="fa-solid fa-circle" style="font-size: 0.5rem;"></i> ${slot.status}</span>
        
        ${slot.status === 'AVAILABLE' ? `
          <button class="btn btn-primary btn-sm btn-block mt-2 btn-reserve-slot">
            <i class="fa-solid fa-bookmark"></i> Reserve
          </button>
        ` : ''}
      `;

      const reserveBtn = card.querySelector('.btn-reserve-slot');
      if (reserveBtn) {
        reserveBtn.addEventListener('click', () => {
          if (!isClientLoggedIn()) {
            openAuthModal('login');
            showClientToast('Please sign in to reserve this slot.', 'warning');
          } else {
            openBookingModal(slot.id, slot.slot_number);
          }
        });
      }

      container.appendChild(card);
    });
  }

  // BOOKING CONFIRMATION MODAL HELPER
  async function openBookingModal(slotId, slotNumber) {
    try {
      bookingModalSlotNum.textContent = `"${slotNumber}"`;
      if (modalSlotLabel) modalSlotLabel.textContent = slotNumber;
      modalBookingSlotId.value = slotId;

      const res = await ClientVehicleAPI.getAll();
      if (res.success && res.vehicles.length > 0) {
        populateSelectOptions(modalSelectVehicle, res.vehicles, 'id', v => `${v.vehicle_number} (${v.vehicle_type})`, '-- Select Your Vehicle --');
        bookingModal.classList.add('active');
      } else {
        showClientToast('You haven\'t added a vehicle yet. Please add a vehicle first.', 'warning');
        switchView('view-vehicles');
      }
    } catch (err) {
      showClientToast('Error loading your vehicles.', 'error');
    }
  }

  if (btnCloseBookingModal) {
    btnCloseBookingModal.addEventListener('click', () => {
      bookingModal.classList.remove('active');
    });
  }

  if (formModalBooking) {
    formModalBooking.addEventListener('submit', async (e) => {
      e.preventDefault();
      const slot_id = modalBookingSlotId.value;
      const vehicle_id = modalSelectVehicle.value;

      if (!vehicle_id || !slot_id) return;

      try {
        const res = await ClientParkingAPI.reserve(vehicle_id, slot_id);
        if (res.success) {
          showClientToast(`Slot ${res.reservation?.slot_number || ''} reserved successfully.`, 'success');
          bookingModal.classList.remove('active');
          switchView('view-active');
        }
      } catch (err) {
        showClientToast(err.message || 'Reservation failed.', 'error');
      }
    });
  }

  // 3. DATA LOADER: MY RESERVATION & ACTIVE PARKING
  async function loadActiveParkingsViewData() {
    if (!isClientLoggedIn()) return;

    try {
      const res = await ClientParkingAPI.getActive();
      if (res.success) {
        renderActiveParkingsList(res.records);
      }
    } catch (err) {
      showClientToast('Error fetching active reservation.', 'error');
    }
  }

  if (btnRefreshActive) {
    btnRefreshActive.addEventListener('click', () => {
      loadActiveParkingsViewData();
      showClientToast('Refreshed active reservations.', 'info');
    });
  }

  function renderActiveParkingsList(records) {
    if (!activeParkingsContainer) return;
    activeParkingsContainer.innerHTML = '';

    // Empty State
    if (records.length === 0) {
      activeParkingsContainer.innerHTML = `
        <div class="empty-state-box">
          <i class="fa-solid fa-bookmark empty-icon"></i>
          <h3 style="font-size: 1.15rem; font-weight: 700; color: var(--text-main); margin-bottom: 0.35rem;">You don't have an active reservation.</h3>
          <p class="text-muted" style="font-size: 0.88rem; margin-bottom: 1.25rem;">Browse available parking slots and reserve your space.</p>
          <button class="btn btn-primary" id="btnEmptyFindParking">
            <i class="fa-solid fa-magnifying-glass"></i> Find Parking
          </button>
        </div>
      `;

      const btn = activeParkingsContainer.querySelector('#btnEmptyFindParking');
      if (btn) btn.addEventListener('click', () => switchView('view-slots'));
      return;
    }

    records.forEach(rec => {
      const card = document.createElement('div');
      card.className = 'active-card';
      
      const isReserved = rec.status === 'RESERVED';
      const timeVal = new Date(isReserved ? rec.reservation_time : rec.entry_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      card.innerHTML = `
        <div class="active-card-header">
          <div style="display: flex; align-items: center; gap: 1rem;">
            <div class="active-slot-badge">
              <i class="fa-solid fa-square-parking"></i> ${rec.slot_number}
            </div>
            <div>
              <div style="font-size: 0.82rem; font-weight: 800; color: ${isReserved ? 'var(--warning)' : 'var(--primary)'}; text-transform: uppercase;">
                ${isReserved ? 'Active Reservation' : 'Active Parking'}
              </div>
              <div style="font-size: 1.3rem; font-weight: 800; font-family: monospace;">
                ${rec.vehicle_number} (${rec.vehicle_type})
              </div>
              <div class="text-muted" style="font-size: 0.85rem; margin-top: 0.2rem;">
                ${isReserved ? 'Reserved at: ' + timeVal : 'Entered at: ' + timeVal}
              </div>
            </div>
          </div>

          <!-- Live Duration Timer for Occupied Slots -->
          ${!isReserved ? `
            <div class="timer-box">
              <i class="fa-solid fa-stopwatch text-success"></i>
              <span id="liveTimerDisplay_${rec.id}">00:00:00</span>
            </div>
          ` : ''}

          <div style="display: flex; gap: 0.75rem; flex-wrap: wrap;">
            ${isReserved ? `
              <button class="btn btn-primary btn-start-parking" data-id="${rec.id}" data-slot="${rec.slot_number}" data-veh="${rec.vehicle_number}" data-qr="${rec.qr_code || ''}">
                <i class="fa-solid fa-qrcode"></i> Scan QR & Start
              </button>
              <button class="btn btn-outline btn-cancel-reservation" data-id="${rec.id}" data-slot="${rec.slot_number}" style="color: var(--danger); border-color: #fca5a5;">
                <i class="fa-solid fa-ban"></i> Cancel Reservation
              </button>
            ` : `
              <button class="btn btn-danger btn-exit-parking" data-id="${rec.id}">
                <i class="fa-solid fa-right-from-bracket"></i> Exit Parking
              </button>
            `}
          </div>
        </div>

        <div style="font-size: 0.88rem; padding: 0.75rem 1rem; border-radius: var(--radius-md); background: rgba(255,255,255,0.7); border: 1px solid var(--border-color);">
          ${isReserved ? `
            <i class="fa-solid fa-qrcode" style="color: var(--primary);"></i> 
            <strong>Your parking timer has not started yet.</strong> Scan the QR code at your reserved parking bay to start your session.
          ` : `
            <i class="fa-solid fa-circle-check text-success"></i> 
            <strong>Status: OCCUPIED</strong> | Parking timer is currently running. Exit parking when leaving.
          `}
        </div>
      `;

      if (isReserved) {
        card.querySelector('.btn-start-parking').addEventListener('click', () => {
          openStartParkingModal(rec.id, rec.slot_number, rec.vehicle_number, rec.qr_code);
        });

        card.querySelector('.btn-cancel-reservation').addEventListener('click', () => {
          openCancelModal(rec.id, rec.slot_number);
        });
      } else {
        card.querySelector('.btn-exit-parking').addEventListener('click', () => {
          openClientExitModal(rec.id);
        });

        // Start Live Timer for Parked Slot
        if (rec.entry_time) {
          const timerSpan = card.querySelector(`#liveTimerDisplay_${rec.id}`);
          const entryMs = new Date(rec.entry_time).getTime();

          const intervalId = setInterval(() => {
            const now = Date.now();
            const diffSec = Math.max(0, Math.floor((now - entryMs) / 1000));
            const hrs = String(Math.floor(diffSec / 3600)).padStart(2, '0');
            const mins = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
            const secs = String(diffSec % 60).padStart(2, '0');
            if (timerSpan) timerSpan.textContent = `${hrs}:${mins}:${secs}`;
          }, 1000);

          liveTimerIntervals.push(intervalId);
        }
      }

      activeParkingsContainer.appendChild(card);
    });
  }

  let currentPendingStartQrCode = null;
  let html5QrCodeScanner = null;

  // START PARKING MODAL HELPER
  function openStartParkingModal(recordId, slotNum, vehNum, qrCode) {
    currentPendingStartRecordId = recordId;
    currentPendingStartQrCode = qrCode;
    if (startModalSlotNum) startModalSlotNum.textContent = slotNum;
    if (startModalVehNum) startModalVehNum.textContent = vehNum;
    const startModalQrToken = document.getElementById('startModalQrToken');
    if (startModalQrToken) startModalQrToken.textContent = qrCode || `QR-PARK-${slotNum}`;
    
    const statusMsg = document.getElementById('qrScannerStatusMsg');
    const isLocalhost = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
    const isHttps = window.location.protocol === 'https:';
    const hasMediaDevices = Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

    if (statusMsg) {
      if (!hasMediaDevices || (!isHttps && !isLocalhost)) {
        statusMsg.innerHTML = `
          <div style="background: #eff6ff; border: 1px solid #bfdbfe; color: #1e40af; padding: 0.8rem; border-radius: var(--radius-md); font-size: 0.85rem; line-height: 1.4; text-align: left; margin-bottom: 0.5rem;">
            <i class="fa-solid fa-circle-info text-primary"></i> <strong>Mobile Scanning Tip:</strong><br>
            You can scan the physical parking QR code using your phone's normal <strong>Camera or Google Lens app</strong>. It will open your arrival link directly.
          </div>
          <p class="text-muted" style="font-size: 0.85rem; margin: 0.25rem 0;">Or click "Start Camera Scanner" below to attempt in-app camera scanning.</p>
        `;
      } else {
        statusMsg.innerHTML = '<i class="fa-solid fa-camera text-primary" style="font-size: 1.5rem; margin-bottom: 0.4rem;"></i><br>Click "Start Camera Scanner" to allow camera access and scan the slot\'s QR code.';
      }
    }

    startParkingModal.classList.add('active');
  }

  async function closeStartParkingModal() {
    await stopCameraQrScan();
    startParkingModal.classList.remove('active');
    currentPendingStartRecordId = null;
    currentPendingStartQrCode = null;
  }

  if (btnCloseStartParkingModal) btnCloseStartParkingModal.addEventListener('click', closeStartParkingModal);
  if (btnDismissStartModal) btnDismissStartModal.addEventListener('click', closeStartParkingModal);

  const btnStartCameraScan = document.getElementById('btnStartCameraScan');
  if (btnStartCameraScan) {
    btnStartCameraScan.addEventListener('click', () => {
      startCameraQrScan();
    });
  }

  async function startCameraQrScan() {
    const statusMsg = document.getElementById('qrScannerStatusMsg');
    if (!window.Html5Qrcode) {
      if (statusMsg) statusMsg.innerHTML = '<span class="text-danger">QR Scanner library loading error.</span>';
      return;
    }

    const isLocalhost = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
    const isHttps = window.location.protocol === 'https:';
    const hasMediaDevices = Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

    // Check Secure Context / HTTP LAN restriction
    if (!hasMediaDevices || (!isHttps && !isLocalhost)) {
      if (statusMsg) {
        statusMsg.innerHTML = `
          <div style="background: #fffbebf5; border: 1px solid #fcd34d; color: #92400e; padding: 0.9rem; border-radius: var(--radius-md); font-size: 0.85rem; line-height: 1.5; text-align: left; margin-bottom: 0.75rem;">
            <div style="font-weight: 800; font-size: 0.92rem; color: #b45309; margin-bottom: 0.35rem; display: flex; align-items: center; gap: 0.4rem;">
              <i class="fa-solid fa-lock text-warning"></i> Camera scanning requires HTTPS on this device.
            </div>
            <p style="margin: 0 0 0.5rem 0; color: #78350f;">
              In-app browser camera access is restricted by mobile web security policies over HTTP LAN (<code>${window.location.origin}</code>).
            </p>
            <div style="background: #ffffff; padding: 0.6rem 0.75rem; border-radius: 6px; border: 1px solid #fef3c7; margin-bottom: 0.5rem; color: #0f172a;">
              <i class="fa-solid fa-mobile-screen-button text-primary"></i> <strong>Recommended:</strong><br>
              Scan the parking QR using your phone's normal <strong>Camera or Google Lens app</strong> to open your arrival confirmation link directly.
            </div>
          </div>
          <button class="btn btn-primary btn-block btn-sm" id="btnFallbackVerifyQr" style="padding: 0.65rem;">
            <i class="fa-solid fa-circle-check"></i> Confirm Arrival for Reserved Slot (${startModalSlotNum ? startModalSlotNum.textContent : ''})
          </button>
        `;

        const fallbackBtn = document.getElementById('btnFallbackVerifyQr');
        if (fallbackBtn) {
          fallbackBtn.addEventListener('click', () => {
            handleQrScanSuccess(currentPendingStartQrCode);
          });
        }
      }
      return;
    }

    try {
      if (html5QrCodeScanner) {
        await stopCameraQrScan();
      }

      html5QrCodeScanner = new Html5Qrcode("qrScannerReader");
      if (statusMsg) statusMsg.innerHTML = '<i class="fa-solid fa-spinner fa-spin text-primary"></i> Requesting camera permission...';

      const config = { fps: 10, qrbox: { width: 220, height: 220 } };

      try {
        await html5QrCodeScanner.start(
          { facingMode: "environment" },
          config,
          async (decodedText) => {
            await stopCameraQrScan();
            if (statusMsg) statusMsg.innerHTML = `<span style="color: var(--primary); font-weight: 800;"><i class="fa-solid fa-circle-check"></i> Scanned: ${decodedText}</span>`;
            handleQrScanSuccess(decodedText);
          },
          () => {}
        );
      } catch (facingErr) {
        // Fallback to getting list of cameras
        const cameras = await Html5Qrcode.getCameras();
        if (cameras && cameras.length > 0) {
          const cameraId = cameras[cameras.length - 1].id;
          await html5QrCodeScanner.start(
            cameraId,
            config,
            async (decodedText) => {
              await stopCameraQrScan();
              if (statusMsg) statusMsg.innerHTML = `<span style="color: var(--primary); font-weight: 800;"><i class="fa-solid fa-circle-check"></i> Scanned: ${decodedText}</span>`;
              handleQrScanSuccess(decodedText);
            },
            () => {}
          );
        } else {
          throw facingErr;
        }
      }

      if (statusMsg) statusMsg.innerHTML = '<span style="color: var(--primary); font-weight: 700;"><i class="fa-solid fa-camera"></i> Camera active. Align slot QR code in the box.</span>';
    } catch (err) {
      console.warn("Camera access error:", err);
      let errorTitle = "Camera Access Error";
      let errorDetail = "Camera access denied or unavailable on this device.";

      if (err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError")) {
        errorTitle = "Camera Permission Denied";
        errorDetail = "Camera permission was denied. Please open your browser site settings, set Camera permission to <strong>Allow</strong>, and try again.";
      } else if (err && (err.name === "NotFoundError" || err.name === "DevicesNotFoundError")) {
        errorTitle = "No Camera Device Found";
        errorDetail = "No camera hardware was detected on your device.";
      } else if (err && (err.name === "NotReadableError" || err.name === "TrackStartError")) {
        errorTitle = "Camera In Use";
        errorDetail = "Your camera is currently being used by another app. Please close other camera apps and try again.";
      }

      if (statusMsg) {
        statusMsg.innerHTML = `
          <div style="background: #fef2f2; border: 1px solid #fca5a5; color: #991b1b; padding: 0.9rem; border-radius: var(--radius-md); font-size: 0.85rem; line-height: 1.5; text-align: left; margin-bottom: 0.75rem;">
            <div style="font-weight: 800; font-size: 0.92rem; color: #dc2626; margin-bottom: 0.35rem; display: flex; align-items: center; gap: 0.4rem;">
              <i class="fa-solid fa-triangle-exclamation"></i> ${errorTitle}
            </div>
            <div style="color: #7f1d1d; margin-bottom: 0.5rem;">
              ${errorDetail}
            </div>
            <div style="background: #ffffff; padding: 0.6rem 0.75rem; border-radius: 6px; border: 1px solid #fee2e2; color: #0f172a;">
              <i class="fa-solid fa-mobile-screen-button text-primary"></i> <strong>Alternative:</strong> Scan using your phone's normal <strong>Camera / Google Lens app</strong>.
            </div>
          </div>
          <button class="btn btn-primary btn-block btn-sm" id="btnFallbackVerifyQr" style="padding: 0.65rem;">
            <i class="fa-solid fa-circle-check"></i> Confirm Arrival for Reserved Slot
          </button>
        `;

        const fallbackBtn = document.getElementById('btnFallbackVerifyQr');
        if (fallbackBtn) {
          fallbackBtn.addEventListener('click', () => {
            handleQrScanSuccess(currentPendingStartQrCode);
          });
        }
      }
    }
  }

  async function stopCameraQrScan() {
    if (html5QrCodeScanner) {
      try {
        await html5QrCodeScanner.stop();
        html5QrCodeScanner.clear();
      } catch (e) {}
      html5QrCodeScanner = null;
    }
  }

  async function handleQrScanSuccess(qrText) {
    if (!currentPendingStartRecordId) return;

    try {
      const res = await ClientParkingAPI.confirmArrival(currentPendingStartRecordId, qrText || currentPendingStartQrCode);
      if (res.success) {
        showClientToast('QR verification successful! Parking timer started.', 'success');
        closeStartParkingModal();
        loadActiveParkingsViewData();
      }
    } catch (err) {
      showClientToast(err.message || 'Invalid QR code for this reservation.', 'error');
    }
  }

  // CANCEL RESERVATION MODAL HELPER
  function openCancelModal(recordId, slotNum) {
    currentPendingCancelRecordId = recordId;
    if (cancelModalSlot) cancelModalSlot.textContent = slotNum;
    cancelModal.classList.add('active');
  }

  function closeCancelModal() {
    cancelModal.classList.remove('active');
    currentPendingCancelRecordId = null;
  }

  if (btnCloseCancelModal) btnCloseCancelModal.addEventListener('click', closeCancelModal);
  if (btnDismissCancelModal) btnDismissCancelModal.addEventListener('click', closeCancelModal);

  if (btnConfirmCancelBooking) {
    btnConfirmCancelBooking.addEventListener('click', async () => {
      if (!currentPendingCancelRecordId) return;

      try {
        const res = await ClientParkingAPI.cancel(currentPendingCancelRecordId);
        if (res.success) {
          showClientToast('Reservation cancelled. ₹20 cancellation fee applied.', 'info');
          closeCancelModal();
          loadActiveParkingsViewData();
        }
      } catch (err) {
        showClientToast(err.message || 'Cancellation failed.', 'error');
      }
    });
  }

  // EXIT CHECKOUT MODAL HELPER
  async function openClientExitModal(recordId) {
    currentPendingExitRecordId = recordId;

    try {
      const res = await ClientParkingAPI.getActive();
      const record = res.records.find(r => r.id === recordId);

      if (!record) return;

      const entryTime = new Date(record.entry_time || record.reservation_time);
      const currentTime = new Date();
      const diffMs = currentTime.getTime() - entryTime.getTime();
      const estMinutes = Math.max(1, Math.ceil(diffMs / (1000 * 60)));
      const estHours = Math.ceil(estMinutes / 60);
      const estFee = estHours <= 1 ? 20 : 20 + (estHours - 1) * 10;

      exitReceiptContainer.innerHTML = `
        <div style="background: var(--bg-app); padding: 1.15rem; border-radius: var(--radius-md); border: 1px solid var(--border-color); line-height: 1.8; font-size: 0.9rem;">
          <p><strong>Vehicle Number:</strong> <span style="color: var(--primary); font-size: 1.1rem; font-weight: 800;">${record.vehicle_number}</span></p>
          <p><strong>Parking Slot:</strong> ${record.slot_number} (${record.slot_type})</p>
          <p><strong>Entry Timestamp:</strong> ${entryTime.toLocaleString()}</p>
          <p><strong>Parking Duration:</strong> ~${estMinutes} minutes</p>
          <hr style="border: 0; border-top: 1px solid var(--border-color); margin: 0.85rem 0;">
          <p style="font-size: 1.15rem;"><strong>Total Parking Fee:</strong> <span style="color: var(--primary); font-weight: 800;">₹${estFee.toFixed(2)}</span></p>
        </div>
      `;

      clientExitModal.classList.add('active');
    } catch (err) {
      showClientToast('Error loading exit receipt.', 'error');
    }
  }

  if (btnCloseExitModal) {
    btnCloseExitModal.addEventListener('click', () => {
      clientExitModal.classList.remove('active');
      currentPendingExitRecordId = null;
    });
  }

  if (btnConfirmClientExit) {
    btnConfirmClientExit.addEventListener('click', async () => {
      if (!currentPendingExitRecordId) return;

      try {
        const res = await ClientParkingAPI.exit(currentPendingExitRecordId);
        if (res.success) {
          showClientToast('Parking exited successfully.', 'success');
          clientExitModal.classList.remove('active');
          currentPendingExitRecordId = null;
          loadActiveParkingsViewData();
        }
      } catch (err) {
        showClientToast(err.message || 'Exit checkout failed.', 'error');
      }
    });
  }

  // 4. DATA LOADER: MY VEHICLES
  async function loadVehiclesViewData() {
    if (!isClientLoggedIn()) return;

    try {
      const res = await ClientVehicleAPI.getAll();
      if (res.success) {
        renderVehiclesGrid(res.vehicles);
      }
    } catch (err) {
      showClientToast('Error fetching vehicles.', 'error');
    }
  }

  function renderVehiclesGrid(vehicles) {
    if (!myVehiclesGrid) return;
    myVehiclesGrid.innerHTML = '';

    // Empty state
    if (vehicles.length === 0) {
      myVehiclesGrid.innerHTML = `
        <div class="empty-state-box" style="grid-column: 1 / -1;">
          <i class="fa-solid fa-car-side empty-icon"></i>
          <h3 style="font-size: 1.15rem; font-weight: 700; color: var(--text-main); margin-bottom: 0.35rem;">You haven't added a vehicle yet.</h3>
          <p class="text-muted" style="font-size: 0.88rem; margin-bottom: 1.25rem;">Add your vehicle to start reserving parking slots.</p>
          <button class="btn btn-primary" id="btnEmptyAddVehicle">
            <i class="fa-solid fa-plus"></i> + Add Vehicle
          </button>
        </div>
      `;

      const btn = myVehiclesGrid.querySelector('#btnEmptyAddVehicle');
      if (btn) btn.addEventListener('click', openAddVehicleModal);
      return;
    }

    vehicles.forEach(v => {
      const card = document.createElement('div');
      card.className = 'vehicle-card';
      const iconClass = v.vehicle_type === 'Bike' ? 'fa-motorcycle' : 'fa-car-side';

      card.innerHTML = `
        <div style="display: flex; align-items: center; justify-content: space-between;">
          <span class="vehicle-plate">${v.vehicle_number}</span>
          <i class="fa-solid ${iconClass}" style="font-size: 1.5rem; color: var(--primary);"></i>
        </div>
        <div style="font-size: 0.88rem; color: var(--text-muted);">
          <div><strong>Category:</strong> ${v.vehicle_type}</div>
          <div><strong>Owner:</strong> ${v.owner_name}</div>
        </div>
        <button class="btn btn-outline btn-sm btn-delete-vehicle" data-id="${v.id}" style="border-color: var(--danger-light); color: var(--danger);">
          <i class="fa-solid fa-trash-can"></i> Remove Vehicle
        </button>
      `;

      card.querySelector('.btn-delete-vehicle').addEventListener('click', () => {
        confirmDeleteVehicle(v.id, v.vehicle_number);
      });

      myVehiclesGrid.appendChild(card);
    });
  }

  function openAddVehicleModal() {
    if (!isClientLoggedIn()) {
      openAuthModal('login');
      showClientToast('Please sign in to add a vehicle.', 'warning');
      return;
    }
    addVehicleModal.classList.add('active');
  }

  if (btnOpenAddVehicleModal) btnOpenAddVehicleModal.addEventListener('click', openAddVehicleModal);
  if (btnCloseAddVehModal) btnCloseAddVehModal.addEventListener('click', () => addVehicleModal.classList.remove('active'));

  if (formModalAddVehicle) {
    formModalAddVehicle.addEventListener('submit', async (e) => {
      e.preventDefault();
      const vehicle_number = document.getElementById('modalVehNumber').value;
      const vehicle_type = document.getElementById('modalVehType').value;
      const owner_contact = document.getElementById('modalVehContact').value;

      try {
        const res = await ClientVehicleAPI.add({ vehicle_number, vehicle_type, owner_contact });
        if (res.success) {
          showClientToast(`Vehicle "${res.vehicle.vehicle_number}" added successfully.`, 'success');
          formModalAddVehicle.reset();
          addVehicleModal.classList.remove('active');
          loadVehiclesViewData();
        }
      } catch (err) {
        showClientToast(err.message || 'Failed to add vehicle.', 'error');
      }
    });
  }

  async function confirmDeleteVehicle(id, vehicleNumber) {
    if (!confirm(`Are you sure you want to remove vehicle "${vehicleNumber}"?`)) return;

    try {
      const res = await ClientVehicleAPI.delete(id);
      if (res.success) {
        showClientToast(`Vehicle "${vehicleNumber}" removed.`, 'info');
        loadVehiclesViewData();
      }
    } catch (err) {
      showClientToast(err.message || 'Failed to remove vehicle.', 'error');
    }
  }

  // 5. DATA LOADER: PARKING HISTORY
  async function loadHistoryViewData() {
    if (!isClientLoggedIn()) return;

    try {
      const res = await ClientParkingAPI.getHistory();
      if (res.success) {
        renderHistoryViews(res.records);
      }
    } catch (err) {
      showClientToast('Error loading history.', 'error');
    }
  }

  if (btnRefreshHistory) {
    btnRefreshHistory.addEventListener('click', () => {
      loadHistoryViewData();
      showClientToast('Refreshed history.', 'info');
    });
  }

  function renderHistoryViews(records) {
    if (!clientHistoryTableBody || !clientHistoryCardsMobile) return;
    clientHistoryTableBody.innerHTML = '';
    clientHistoryCardsMobile.innerHTML = '';

    // Empty state
    if (records.length === 0) {
      const emptyHtml = `
        <div class="empty-state-box">
          <i class="fa-solid fa-clock-rotate-left empty-icon"></i>
          <h3 style="font-size: 1.15rem; font-weight: 700; color: var(--text-main); margin-bottom: 0.35rem;">Your parking history will appear here.</h3>
          <p class="text-muted" style="font-size: 0.88rem;">Once you reserve and park, your activity history will be tracked.</p>
        </div>
      `;
      clientHistoryTableBody.innerHTML = `<tr><td colspan="8" style="padding: 0;">${emptyHtml}</td></tr>`;
      clientHistoryCardsMobile.innerHTML = emptyHtml;
      return;
    }

    records.forEach(rec => {
      const timeVal = rec.reservation_time || rec.entry_time;
      const dateStr = new Date(timeVal).toLocaleDateString();
      const entryTimeStr = rec.entry_time ? new Date(rec.entry_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--';
      const exitTimeStr = rec.exit_time ? new Date(rec.exit_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--';
      
      let durationStr = '--';
      if (rec.status === 'COMPLETED') durationStr = `${rec.duration_minutes} mins`;
      else if (rec.status === 'PARKED') durationStr = 'In Progress';
      else if (rec.status === 'RESERVED') durationStr = 'Reserved';

      let feeStr = '--';
      if (rec.parking_fee && parseFloat(rec.parking_fee) > 0) feeStr = `₹${parseFloat(rec.parking_fee).toFixed(2)}`;
      else if (rec.cancellation_fee && parseFloat(rec.cancellation_fee) > 0) feeStr = `₹${parseFloat(rec.cancellation_fee).toFixed(2)} (Fee)`;

      let statusBadge = `<span class="status-badge available">${rec.status}</span>`;
      if (rec.status === 'RESERVED') statusBadge = '<span class="status-badge reserved">RESERVED</span>';
      if (rec.status === 'PARKED') statusBadge = '<span class="status-badge occupied">PARKED</span>';
      if (rec.status === 'CANCELLED' || rec.status === 'EXPIRED') statusBadge = `<span class="status-badge occupied" style="background:#dc2626;">${rec.status}</span>`;

      // 1. Desktop Table Row
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${dateStr}</td>
        <td><strong>${rec.slot_number}</strong></td>
        <td><strong style="color: var(--primary);">${rec.vehicle_number}</strong> (${rec.vehicle_type})</td>
        <td>${entryTimeStr}</td>
        <td>${exitTimeStr}</td>
        <td>${durationStr}</td>
        <td>${statusBadge}</td>
        <td><strong>${feeStr}</strong></td>
      `;
      clientHistoryTableBody.appendChild(tr);

      // 2. Mobile Responsive Card
      const mobCard = document.createElement('div');
      mobCard.className = 'history-card-item';
      mobCard.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <span style="font-weight: 800; font-size: 1.05rem; color: var(--primary);">Slot ${rec.slot_number}</span>
          ${statusBadge}
        </div>
        <div><strong>Vehicle:</strong> ${rec.vehicle_number} (${rec.vehicle_type})</div>
        <div><strong>Date:</strong> ${dateStr}</div>
        <div><strong>Entry:</strong> ${entryTimeStr} | <strong>Exit:</strong> ${exitTimeStr}</div>
        <div><strong>Duration:</strong> ${durationStr} | <strong>Fee:</strong> ${feeStr}</div>
      `;
      clientHistoryCardsMobile.appendChild(mobCard);
    });
  }

  // 6. DATA LOADER: PROFILE
  async function loadProfileViewData() {
    if (!isClientLoggedIn()) return;

    try {
      const res = await ClientAuthAPI.getMe();
      if (res.success) {
        const { user } = res;
        if (profileFullName) profileFullName.textContent = user.name || 'Client User';
        if (profileEmail) profileEmail.textContent = user.email || 'user@example.com';
      }
    } catch (err) {
      console.error('Profile fetch error:', err);
    }
  }

  // HELPER: POPULATE SELECT DROPDOWNS
  function populateSelectOptions(selectEl, items, valueProp, labelFn, defaultText) {
    if (!selectEl) return;
    selectEl.innerHTML = `<option value="">${defaultText}</option>`;
    items.forEach(item => {
      const opt = document.createElement('option');
      opt.value = item[valueProp];
      opt.textContent = labelFn(item);
      selectEl.appendChild(opt);
    });
  }

  // HELPER: TOAST NOTIFICATIONS
  function showClientToast(message, type = 'info') {
    const toastContainer = document.getElementById('clientToastContainer');
    if (!toastContainer) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    let iconClass = 'fa-circle-info';
    if (type === 'success') iconClass = 'fa-circle-check';
    if (type === 'error') iconClass = 'fa-circle-xmark';
    if (type === 'warning') iconClass = 'fa-triangle-exclamation';

    toast.innerHTML = `
      <i class="fa-solid ${iconClass}" style="color: ${type === 'success' ? 'var(--primary)' : type === 'error' ? 'var(--danger)' : type === 'warning' ? 'var(--warning)' : 'var(--secondary)'};"></i>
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
