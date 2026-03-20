/* ========================================
   HISONLY Worship Team Hub – schedule-app.js
   ======================================== */

// ============================================================
// FIREBASE INIT
// ============================================================
const firebaseConfig = {
    apiKey: "AIzaSyDvtojnfSY4EfZb_bULpJ-E1vJ1c6UcolA",
    authDomain: "hisonly-worship.firebaseapp.com",
    databaseURL: "https://hisonly-worship-default-rtdb.firebaseio.com",
    projectId: "hisonly-worship",
    storageBucket: "hisonly-worship.firebasestorage.app",
    messagingSenderId: "489309430356",
    appId: "1:489309430356:web:bb5a56dd06575ae61183c1"
};
firebase.initializeApp(firebaseConfig);
const db = firebase.database();

// In-memory cache — kept in sync with Firebase via real-time listener
let _servicesCache = {};
let _availabilityCache = {};

// ============================================================
// TEAM ACCOUNTS
// ============================================================
const DEFAULT_ACCOUNTS = [
    { username: 'joenah', password: 'hisonly2024', name: 'Joenah Manalo', role: 'admin', position: 'Worship Leader' },
    { username: 'adam', password: 'hisonly2024', name: 'Adam Barte', role: 'admin', position: 'Asst. Worship Leader' },
    { username: 'zion', password: 'hisonly2024', name: 'Zion Judah Barte', role: 'admin', position: 'Youth Worship Coord.' },
    { username: 'patricia', password: 'hisonly2024', name: 'Patricia Sargento', role: 'admin', position: 'Vocal Director' },
    { username: 'hayneeka', password: 'hisonly2024', name: 'Hayneeka Vergara', role: 'admin', position: 'Creative Director' },
    { username: 'michael', password: 'hisonly2024', name: 'Michael Chen', role: 'member', position: 'Video Director' },
    { username: 'prince', password: 'hisonly2024', name: 'Prince Billones', role: 'member', position: 'Videographer' },
    { username: 'dave', password: 'hisonly2024', name: 'Dave Pomasin', role: 'member', position: 'Junior Videographer' },
    { username: 'daryl', password: 'hisonly2024', name: 'Daryl Gonzaga', role: 'member', position: 'Junior Videographer' },
    { username: 'ivan', password: 'hisonly2024', name: 'Ivan Billones', role: 'member', position: 'Junior Videographer' },
    { username: 'jerem', password: 'hisonly2024', name: 'Jerem Lapitan', role: 'member', position: 'Tenor' },
    { username: 'cyrus', password: 'hisonly2024', name: 'Cyrus Caminong', role: 'member', position: 'Guitarist' },
    { username: 'daniel', password: 'hisonly2024', name: 'Daniel Barte', role: 'member', position: 'Guitarist' },
    { username: 'abby', password: 'hisonly2024', name: 'Abigail Dominguez', role: 'member', position: 'Alto' },
    { username: 'ethan', password: 'hisonly2024', name: 'Ethan Torres', role: 'member', position: 'Vocalist' },
    { username: 'james', password: 'hisonly2024', name: 'James Anderson', role: 'member', position: 'Lead Guitarist' },
    { username: 'emma', password: 'hisonly2024', name: 'Emma Wilson', role: 'member', position: 'Keyboardist' },
    { username: 'lucas', password: 'hisonly2024', name: 'Lucas Brown', role: 'member', position: 'Drummer' },
    { username: 'olivia', password: 'hisonly2024', name: 'Olivia Davis', role: 'member', position: 'Bass Guitarist' },
    { username: 'noah', password: 'hisonly2024', name: 'Noah Miller', role: 'member', position: 'Acoustic Guitarist' },
    { username: 'ava', password: 'hisonly2024', name: 'Ava Thompson', role: 'member', position: 'Violinist' }
];

function getAccounts() {
    const custom = load('ho_accounts', []);
    return [...DEFAULT_ACCOUNTS, ...custom];
}

function saveAccount(acc) {
    const custom = load('ho_accounts', []);
    custom.push(acc);
    save('ho_accounts', custom);
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// ============================================================
// STATE
// ============================================================
let currentUser = null;
let scheduleMonth = null; // {year, month}
let availMonth = null;
let adminMonth = null;
let activeView = 'dashboard';
let selectedServiceId = null; // currently open service in panel
let pendingAssignments = {}; // temp state while assigning

// ============================================================
// LOCALSTORAGE HELPERS (used only for accounts & session)
// ============================================================
function load(key, fallback = null) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch { return fallback; }
}
function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch { }
}

// Services — backed by Firebase Realtime Database
function getServices() { return _servicesCache; }
function saveServices(s) {
    _servicesCache = s;
    db.ref('services').set(s).catch(err => console.error('Firebase write (services):', err));
}

// Availability — backed by Firebase Realtime Database
function getAvailability() { return _availabilityCache; }
function saveAvailability(a) {
    _availabilityCache = a;
    db.ref('availability').set(a).catch(err => console.error('Firebase write (availability):', err));
}

/**
 * Firebase converts arrays to objects ({0:..., 1:...}) when storing.
 * This converts them back to real JS arrays so .forEach/.push work correctly.
 */
function normalizeServices(data) {
    if (!data) return {};
    Object.values(data).forEach(svc => {
        // Fix songs array
        if (svc.songs && !Array.isArray(svc.songs)) {
            svc.songs = Object.values(svc.songs);
        }
        if (!Array.isArray(svc.songs)) svc.songs = [];
        // Fix assigned array
        if (svc.assigned && !Array.isArray(svc.assigned)) {
            svc.assigned = Object.values(svc.assigned);
        }
        if (!Array.isArray(svc.assigned)) svc.assigned = [];
    });
    return data;
}

// Session
function getSession() { try { const v = sessionStorage.getItem('ho_user'); return v ? JSON.parse(v) : null; } catch { return null; } }
function saveSession(u) { sessionStorage.setItem('ho_user', JSON.stringify(u)); }
function clearSession() { sessionStorage.removeItem('ho_user'); }

// ============================================================
// SERVICE ID & GENERATION
// ============================================================
function serviceId(date, type) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}_${type}`;
}

/**
 * Generate service slots (Sundays + Wednesdays) for a given year/month.
 * Merges into the services store without overwriting existing data.
 */
function ensureServicesForMonth(year, month) {
    const services = getServices();
    const d = new Date(year, month, 1);
    while (d.getMonth() === month) {
        const dow = d.getDay();
        let type = null;
        if (dow === 0) type = 'sunday';
        if (dow === 3) type = 'wednesday';
        if (type) {
            const sid = serviceId(d, type);
            if (!services[sid]) {
                services[sid] = { id: sid, date: d.toISOString(), type, assigned: [], songs: [] };
            }
        }
        d.setDate(d.getDate() + 1);
    }
    saveServices(services);
}

function getServicesForMonth(year, month) {
    ensureServicesForMonth(year, month);
    const services = getServices();
    return Object.values(services).filter(s => {
        const d = new Date(s.date);
        return d.getFullYear() === year && d.getMonth() === month;
    }).sort((a, b) => new Date(a.date) - new Date(b.date));
}

// ============================================================
// AUTH
// ============================================================
function login(username, password) {
    return getAccounts().find(a => a.username.toLowerCase() === username.toLowerCase() && a.password === password) || null;
}

function initAuth() {
    const form = document.getElementById('loginForm');
    const errEl = document.getElementById('loginError');
    const togglePwd = document.getElementById('togglePassword');

    togglePwd.addEventListener('click', () => {
        const input = document.getElementById('loginPassword');
        input.type = input.type === 'password' ? 'text' : 'password';
    });

    form.addEventListener('submit', e => {
        e.preventDefault();
        errEl.classList.remove('show');
        const username = document.getElementById('loginUsername').value.trim();
        const password = document.getElementById('loginPassword').value;
        const user = login(username, password);
        if (user) {
            currentUser = user;
            saveSession(user);
            bootApp();
        } else {
            errEl.classList.add('show');
            document.getElementById('loginPassword').value = '';
        }
    });
}

// ============================================================
// BOOT
// ============================================================
function bootApp() {
    document.getElementById('loginScreen').classList.add('hidden');
    document.getElementById('appShell').classList.remove('hidden');

    const now = new Date();
    scheduleMonth = { year: now.getFullYear(), month: now.getMonth() };
    availMonth = { year: now.getFullYear(), month: now.getMonth() };
    adminMonth = { year: now.getFullYear(), month: now.getMonth() };

    // Ensure services exist for current + next month
    ensureServicesForMonth(now.getFullYear(), now.getMonth());

    // Populate user info
    applyUserUI();
    populateServiceSelects();
    initNavigation();
    initSidebar();
    initSongForm();
    initQuickSongForm();
    initAssignModal();
    initServicePanel();
    initMemberForm();

    // Show dashboard
    switchView('dashboard');
    updateTopbarDate();
}

function applyUserUI() {
    const initials = currentUser.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
    document.getElementById('userAvatar').textContent = initials;
    document.getElementById('topbarAvatar').textContent = initials;
    document.getElementById('userName').textContent = currentUser.name;
    document.getElementById('userRole').textContent = currentUser.role === 'admin' ? 'Admin' : 'Member';

    if (currentUser.role === 'admin') {
        document.querySelectorAll('.admin-only').forEach(el => el.classList.remove('hidden'));
    }
}

function updateTopbarDate() {
    const now = new Date();
    const opts = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('topbarDate').textContent = now.toLocaleDateString('en-US', opts);
}

// ============================================================
// NAVIGATION
// ============================================================
function initNavigation() {
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            switchView(btn.dataset.view);
            // close sidebar on mobile after nav
            document.getElementById('sidebar').classList.remove('mobile-open');
        });
    });
    document.getElementById('logoutBtn').addEventListener('click', doLogout);
}

function initSidebar() {
    const sidebar = document.getElementById('sidebar');
    document.getElementById('topbarMenu').addEventListener('click', () => {
        sidebar.classList.toggle('mobile-open');
    });
    document.getElementById('sidebarToggle').addEventListener('click', () => {
        sidebar.classList.toggle('mobile-open');
    });
}

function switchView(viewName) {
    activeView = viewName;
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));

    document.getElementById('view' + cap(viewName)).classList.add('active');
    document.querySelector(`.nav-btn[data-view="${viewName}"]`)?.classList.add('active');

    const titles = { dashboard: 'Dashboard', schedule: 'Monthly Schedule', availability: 'My Availability', songs: 'Song Submissions', admin: 'Admin Panel' };
    document.getElementById('topbarTitle').textContent = titles[viewName] || 'Hub';

    if (viewName === 'dashboard') renderDashboard();
    if (viewName === 'schedule') renderScheduleView();
    if (viewName === 'availability') renderAvailabilityView();
    if (viewName === 'songs') renderSongsView();
    if (viewName === 'admin') renderAdminView();
}

function cap(str) { return str.charAt(0).toUpperCase() + str.slice(1); }

function doLogout() {
    clearSession();
    currentUser = null;
    document.getElementById('appShell').classList.add('hidden');
    document.getElementById('loginScreen').classList.remove('hidden');
    document.getElementById('loginUsername').value = '';
    document.getElementById('loginPassword').value = '';
    document.getElementById('loginError').classList.remove('show');
    // Remove admin-only visible items
    document.querySelectorAll('.admin-only').forEach(el => el.classList.add('hidden'));
}

// ============================================================
// DASHBOARD
// ============================================================
function renderDashboard() {
    document.getElementById('dashWelcomeName').textContent = currentUser.name.split(' ')[0];

    const now = new Date();
    const services = getServicesForMonth(now.getFullYear(), now.getMonth());
    const allServices = getServices();
    const allSongs = Object.values(allServices).flatMap(s => s.songs);
    const avail = getAvailability();
    const myAvail = avail[currentUser.username] || {};
    const myYesDays = Object.values(myAvail).filter(v => v === 'yes').length;

    // Stats
    document.getElementById('statMembers').textContent = getAccounts().length;
    document.getElementById('statServices').textContent = services.length;
    document.getElementById('statSongs').textContent = allSongs.length;
    document.getElementById('statAvail').textContent = myYesDays;

    // Next service
    const upcoming = Object.values(allServices)
        .map(s => ({ ...s, _d: new Date(s.date) }))
        .filter(s => s._d >= new Date(now.getFullYear(), now.getMonth(), now.getDate()))
        .sort((a, b) => a._d - b._d);

    const nextSvc = upcoming[0];
    const nextCard = document.getElementById('nextServiceCard');
    if (nextSvc) {
        const d = new Date(nextSvc.date);
        const assignedNames = nextSvc.assigned.map(un => {
            const acc = getAccounts().find(a => a.username === un);
            return acc ? acc.name : un;
        });
        nextCard.innerHTML = `
            <div class="next-service-inner">
                <div class="next-service-date">
                    <div class="day">${d.getDate()}</div>
                    <div class="month">${MONTH_NAMES[d.getMonth()].slice(0, 3)}</div>
                </div>
                <div class="next-service-info">
                    <span class="service-tag ${nextSvc.type}">${nextSvc.type === 'sunday' ? 'Sunday Service' : 'Wednesday Service'}</span>
                    <h4>${formatDate(d)}</h4>
                    <p>${assignedNames.length ? '👥 ' + assignedNames.slice(0, 3).join(', ') + (assignedNames.length > 3 ? ` +${assignedNames.length - 3} more` : '') : 'No ministers assigned yet.'}</p>
                    <p>🎵 ${nextSvc.songs.length} song${nextSvc.songs.length !== 1 ? 's' : ''} submitted</p>
                </div>
            </div>
        `;
    } else {
        nextCard.innerHTML = '<div class="no-data">No upcoming services found.</div>';
    }

    // Recent songs
    const recentSongs = allSongs.slice(-6).reverse();
    const recentList = document.getElementById('recentSongsList');
    if (recentSongs.length) {
        recentList.innerHTML = recentSongs.map(song => {
            const svc = allServices[song.serviceId];
            const svcDate = svc ? formatDate(new Date(svc.date)) : '–';
            return `
                <div class="song-item">
                    <div class="song-item-icon">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M9 18V5l12-2v13"/>
                            <circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>
                        </svg>
                    </div>
                    <div class="song-item-info">
                        <strong>${escHtml(song.title)}</strong>
                        <span>${escHtml(song.artist || '–')} · ${svcDate}</span>
                    </div>
                    <div class="song-item-link">
                        <a href="${escHtml(song.link)}" target="_blank" rel="noopener">Listen ↗</a>
                    </div>
                </div>
            `;
        }).join('');
    } else {
        recentList.innerHTML = '<div class="no-data">No songs submitted yet.</div>';
    }
}

// ============================================================
// SCHEDULE VIEW
// ============================================================
function renderScheduleView() {
    const { year, month } = scheduleMonth;
    document.getElementById('scheduleMonthLabel').textContent = `${MONTH_NAMES[month]} ${year}`;
    document.getElementById('monthNavLabel').textContent = `${MONTH_NAMES[month]} ${year}`;
    renderCalendar(year, month, 'calendarGrid');
}

function renderCalendar(year, month, gridId) {
    ensureServicesForMonth(year, month);
    const services = getServices();
    const grid = document.getElementById(gridId);
    if (!grid) return;
    grid.innerHTML = '';

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = new Date();

    // Blank cells before first day
    for (let i = 0; i < firstDay; i++) {
        const cell = document.createElement('div');
        cell.className = 'cal-cell empty';
        grid.appendChild(cell);
    }

    for (let d = 1; d <= daysInMonth; d++) {
        const date = new Date(year, month, d);
        const dow = date.getDay();
        const isService = dow === 0 || dow === 3;
        const type = dow === 0 ? 'sunday' : dow === 3 ? 'wednesday' : null;
        const sid = type ? serviceId(date, type) : null;
        const svc = sid ? services[sid] : null;
        const isToday = date.toDateString() === today.toDateString();

        const cell = document.createElement('div');
        cell.className = 'cal-cell' + (isService ? ' service-day' : '') + (isToday ? ' today' : '');

        let badges = '';
        if (type) {
            badges += `<span class="cal-badge ${type}">${type === 'sunday' ? 'SUN' : 'WED'}</span>`;
        }
        if (svc && svc.assigned.length) {
            badges += `<span class="cal-badge has-assign">✓ ${svc.assigned.length}</span>`;
        }

        cell.innerHTML = `
            <div class="cal-date">${d}</div>
            <div class="cal-badges">${badges}</div>
        `;

        if (isService && svc) {
            cell.addEventListener('click', () => openServicePanel(svc.id));
        }

        grid.appendChild(cell);
    }
}

document.getElementById('prevMonth').addEventListener('click', () => {
    let { year, month } = scheduleMonth;
    month--; if (month < 0) { month = 11; year--; }
    scheduleMonth = { year, month };
    renderScheduleView();
    document.getElementById('servicePanel').classList.remove('open');
});

document.getElementById('nextMonth').addEventListener('click', () => {
    let { year, month } = scheduleMonth;
    month++; if (month > 11) { month = 0; year++; }
    scheduleMonth = { year, month };
    renderScheduleView();
    document.getElementById('servicePanel').classList.remove('open');
});

// ============================================================
// SERVICE PANEL
// ============================================================
function initServicePanel() {
    document.getElementById('servicePanelClose').addEventListener('click', () => {
        document.getElementById('servicePanel').classList.remove('open');
        selectedServiceId = null;
    });
    document.getElementById('openAssignModal').addEventListener('click', () => {
        if (selectedServiceId) openAssignModal(selectedServiceId);
    });
    document.getElementById('openSongModal').addEventListener('click', () => {
        if (selectedServiceId) openQuickSongModal(selectedServiceId);
    });
}

function openServicePanel(sid) {
    selectedServiceId = sid;
    const services = getServices();
    const svc = services[sid];
    if (!svc) return;

    const d = new Date(svc.date);
    document.getElementById('servicePanelTitle').textContent = formatDate(d);
    document.getElementById('servicePanelTag').textContent = svc.type === 'sunday' ? 'Sunday Service' : 'Wednesday Service';
    document.getElementById('servicePanelTag').className = `service-tag ${svc.type}`;

    renderAssignedList(svc);
    renderServiceSongs(svc);

    document.getElementById('servicePanel').classList.add('open');
    document.getElementById('servicePanel').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function renderAssignedList(svc) {
    const list = document.getElementById('assignedList');
    if (!svc.assigned || svc.assigned.length === 0) {
        list.innerHTML = '<div class="no-data">No ministers assigned.</div>';
        return;
    }
    list.innerHTML = svc.assigned.map(un => {
        const acc = getAccounts().find(a => a.username === un);
        if (!acc) return '';
        const initials = acc.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
        return `
            <div class="assigned-chip">
                <div class="chip-avatar">${initials}</div>
                <div>
                    <div>${escHtml(acc.name)}</div>
                    <div class="chip-role">${escHtml(acc.position)}</div>
                </div>
            </div>
        `;
    }).join('');
}

function renderServiceSongs(svc) {
    const list = document.getElementById('serviceSongList');
    if (!svc.songs || svc.songs.length === 0) {
        list.innerHTML = '<div class="no-data">No songs yet.</div>';
        return;
    }
    list.innerHTML = svc.songs.map(song => `
        <div class="service-song-item">
            <a href="${escHtml(song.link)}" target="_blank" rel="noopener">${escHtml(song.title)}</a>
            ${song.key ? `<span> · Key: ${escHtml(song.key)}</span>` : ''}
            <div class="ssong-meta">${escHtml(song.artist || '')}${song.notes ? ' · ' + escHtml(song.notes) : ''}</div>
        </div>
    `).join('');
}

// ============================================================
// ASSIGN MODAL
// ============================================================
function initAssignModal() {
    document.getElementById('assignModalClose').addEventListener('click', () => {
        document.getElementById('assignModal').classList.add('hidden');
        pendingAssignments = {};
    });
    document.getElementById('assignModal').addEventListener('click', e => {
        if (e.target.id === 'assignModal') {
            document.getElementById('assignModal').classList.add('hidden');
            pendingAssignments = {};
        }
    });
    document.getElementById('saveAssignments').addEventListener('click', saveAssignmentsAction);
}

function openAssignModal(sid) {
    const services = getServices();
    const svc = services[sid];
    if (!svc) return;

    const d = new Date(svc.date);
    document.getElementById('assignModalSubtitle').textContent = formatDate(d) + ' – ' + (svc.type === 'sunday' ? 'Sunday' : 'Wednesday');

    // Seed pending assignments from current
    pendingAssignments = {};
    svc.assigned.forEach(un => { pendingAssignments[un] = true; });

    const avail = getAvailability();
    const list = document.getElementById('assignMemberList');
    list.innerHTML = getAccounts().map(acc => {
        const memberAvail = (avail[acc.username] || {})[sid] || 'unset';
        const isAssigned = !!pendingAssignments[acc.username];
        const initials = acc.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
        const availClass = memberAvail === 'yes' ? 'available' : memberAvail === 'no' ? 'unavailable' : '';
        const assignedClass = isAssigned ? 'assigned' : '';

        return `
            <div class="assign-chip ${availClass} ${assignedClass}" data-username="${acc.username}">
                <div class="assign-chip-avatar">${initials}</div>
                <div class="assign-chip-info">
                    <strong>${escHtml(acc.name)}</strong>
                    <span>${escHtml(acc.position)}</span>
                </div>
                <span class="avail-status-tag ${memberAvail}">${memberAvail === 'unset' ? '–' : memberAvail}</span>
                <div class="assign-chip-check">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                        <polyline points="20 6 9 17 4 12"/>
                    </svg>
                </div>
            </div>
        `;
    }).join('');

    // Toggle on click
    list.querySelectorAll('.assign-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            const un = chip.dataset.username;
            if (pendingAssignments[un]) {
                delete pendingAssignments[un];
                chip.classList.remove('assigned');
            } else {
                pendingAssignments[un] = true;
                chip.classList.add('assigned');
            }
        });
    });

    document.getElementById('assignModal').classList.remove('hidden');
}

function saveAssignmentsAction() {
    if (!selectedServiceId) return;
    const services = getServices();
    const svc = services[selectedServiceId];
    if (!svc) return;

    svc.assigned = Object.keys(pendingAssignments);
    saveServices(services);
    pendingAssignments = {};

    document.getElementById('assignModal').classList.add('hidden');
    openServicePanel(selectedServiceId); // refresh panel
    renderScheduleView();                // refresh calendar badges
    showToast('Assignments saved!', 'success');
}

// ============================================================
// AVAILABILITY VIEW
// ============================================================
function renderAvailabilityView() {
    const { year, month } = availMonth;
    document.getElementById('availMonthLabel').textContent = `${MONTH_NAMES[month]} ${year}`;

    const services = getServicesForMonth(year, month);
    const avail = getAvailability();
    const myAvail = avail[currentUser.username] || {};

    const grid = document.getElementById('availGrid');
    if (services.length === 0) {
        grid.innerHTML = '<div class="no-data">No services found for this month.</div>';
        return;
    }

    grid.innerHTML = services.map(svc => {
        const d = new Date(svc.date);
        const status = myAvail[svc.id] || 'unset';
        return `
            <div class="avail-service-card">
                <div class="avail-service-info">
                    <span class="service-tag ${svc.type}">${svc.type === 'sunday' ? 'Sunday Service' : 'Wednesday Service'}</span>
                    <strong>${formatDate(d)}</strong>
                    <span>${DAY_NAMES[d.getDay()]}, ${MONTH_NAMES[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}</span>
                </div>
                <div class="avail-toggle-group" data-sid="${svc.id}">
                    <button class="avail-toggle-btn yes ${status === 'yes' ? 'active' : ''}" data-val="yes">✓ Yes</button>
                    <button class="avail-toggle-btn maybe ${status === 'maybe' ? 'active' : ''}" data-val="maybe">? Maybe</button>
                    <button class="avail-toggle-btn no ${status === 'no' ? 'active' : ''}" data-val="no">✕ No</button>
                </div>
            </div>
        `;
    }).join('');

    // Bind toggle buttons
    grid.querySelectorAll('.avail-toggle-group').forEach(group => {
        group.querySelectorAll('.avail-toggle-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const sid = group.dataset.sid;
                const val = btn.dataset.val;
                // Visual
                group.querySelectorAll('.avail-toggle-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                // Save
                const avail = getAvailability();
                if (!avail[currentUser.username]) avail[currentUser.username] = {};
                avail[currentUser.username][sid] = val;
                saveAvailability(avail);
                showToast(`Availability set to "${val}"`, 'info');
            });
        });
    });
}

document.getElementById('availPrevMonth').addEventListener('click', () => {
    let { year, month } = availMonth;
    month--; if (month < 0) { month = 11; year--; }
    availMonth = { year, month };
    renderAvailabilityView();
});
document.getElementById('availNextMonth').addEventListener('click', () => {
    let { year, month } = availMonth;
    month++; if (month > 11) { month = 0; year++; }
    availMonth = { year, month };
    renderAvailabilityView();
});

// ============================================================
// SONGS VIEW
// ============================================================
function populateServiceSelects() {
    const now = new Date();
    ensureServicesForMonth(now.getFullYear(), now.getMonth());
    // Also ensure next month
    let nm = now.getMonth() + 1, ny = now.getFullYear();
    if (nm > 11) { nm = 0; ny++; }
    ensureServicesForMonth(ny, nm);

    const services = getServices();
    const upcoming = Object.values(services)
        .map(s => ({ ...s, _d: new Date(s.date) }))
        .filter(s => s._d >= new Date(now.getFullYear(), now.getMonth(), 1))
        .sort((a, b) => a._d - b._d);

    const opts = upcoming.map(s => `<option value="${s.id}">${formatDate(new Date(s.date))} – ${s.type === 'sunday' ? 'Sunday' : 'Wednesday'}</option>`).join('');
    const filterOpts = upcoming.map(s => `<option value="${s.id}">${formatDate(new Date(s.date))} – ${s.type === 'sunday' ? 'Sunday' : 'Wednesday'}</option>`).join('');

    document.getElementById('songService').innerHTML = '<option value="">— Select a service —</option>' + opts;
    document.getElementById('songFilterService').innerHTML = '<option value="all">All Services</option>' + filterOpts;
}

function initSongForm() {
    document.getElementById('songSubmitForm').addEventListener('submit', e => {
        e.preventDefault();
        const title = document.getElementById('songTitle').value.trim();
        const artist = document.getElementById('songArtist').value.trim();
        const sid = document.getElementById('songService').value;
        const key = document.getElementById('songKey').value.trim();
        const link = document.getElementById('songLink').value.trim();
        const notes = document.getElementById('songNotes').value.trim();

        if (!sid) { showToast('Please select a service.', 'error'); return; }

        submitSong({ title, artist, sid, key, link, notes });
        e.target.reset();
        document.getElementById('songService').value = '';
        showToast('Song submitted successfully! 🎵', 'success');
        renderSongsView();
    });

    document.getElementById('songFilterService').addEventListener('change', () => renderSongsView());
}

function submitSong({ title, artist, sid, key, link, notes }) {
    const services = getServices();
    if (!services[sid]) return;
    const song = {
        id: 'song_' + Date.now(),
        serviceId: sid,
        title, artist, key, link, notes,
        submittedBy: currentUser.username,
        submittedAt: new Date().toISOString()
    };
    services[sid].songs.push(song);
    saveServices(services);
}

function renderSongsView() {
    const services = getServices();
    const filterSid = document.getElementById('songFilterService').value;
    const list = document.getElementById('songsMasterList');

    let allSongs = [];
    Object.values(services).forEach(svc => {
        svc.songs.forEach(song => {
            allSongs.push({ ...song, _svc: svc });
        });
    });

    if (filterSid !== 'all') {
        allSongs = allSongs.filter(s => s.serviceId === filterSid);
    }

    allSongs.sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));

    if (!allSongs.length) {
        list.innerHTML = '<div class="no-data">No songs submitted yet.</div>';
        return;
    }

    list.innerHTML = allSongs.map(song => {
        const d = new Date(song._svc.date);
        const accounts = getAccounts();
        const submitter = accounts.find(a => a.username === song.submittedBy);
        const canDelete = currentUser.role === 'admin' || song.submittedBy === currentUser.username;
        return `
            <div class="song-item" data-song-id="${song.id}" data-svc-id="${song.serviceId}">
                <div class="song-item-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M9 18V5l12-2v13"/>
                        <circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>
                    </svg>
                </div>
                <div class="song-item-info">
                    <strong>${escHtml(song.title)}${song.key ? ' <span style="font-size:0.72rem;color:var(--gold)">(' + escHtml(song.key) + ')</span>' : ''}</strong>
                    <span>${escHtml(song.artist || '–')} · ${formatDate(d)} ${song._svc.type === 'sunday' ? '(Sun)' : '(Wed)'}</span>
                    <span style="font-size:0.7rem;color:var(--text-muted)">by ${submitter ? escHtml(submitter.name) : song.submittedBy}${song.notes ? ' · ' + escHtml(song.notes) : ''}</span>
                </div>
                <div class="song-item-link">
                    <a href="${escHtml(song.link)}" target="_blank" rel="noopener">Listen ↗</a>
                </div>
                ${canDelete ? `<button class="song-delete-btn" data-song-id="${song.id}" data-svc-id="${song.serviceId}" title="Remove song">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <polyline points="3 6 5 6 21 6"/>
                        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                        <path d="M10 11v6"/><path d="M14 11v6"/>
                        <path d="M9 6V4h6v2"/>
                    </svg>
                </button>` : ''}
            </div>
        `;
    }).join('');

    list.querySelectorAll('.song-delete-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const songId = btn.dataset.songId;
            const svcId = btn.dataset.svcId;
            deleteSong(svcId, songId);
        });
    });
}

function deleteSong(svcId, songId) {
    const services = getServices();
    if (!services[svcId]) return;
    services[svcId].songs = services[svcId].songs.filter(s => s.id !== songId);
    saveServices(services);
    showToast('Song removed.', 'info');
    renderSongsView();
    if (selectedServiceId === svcId) openServicePanel(svcId);
}

// ============================================================
// QUICK SONG MODAL (from Service Panel)
// ============================================================
function initQuickSongForm() {
    document.getElementById('songModalClose').addEventListener('click', () => {
        document.getElementById('songModal').classList.add('hidden');
    });
    document.getElementById('songModal').addEventListener('click', e => {
        if (e.target.id === 'songModal') document.getElementById('songModal').classList.add('hidden');
    });
    document.getElementById('quickSongForm').addEventListener('submit', e => {
        e.preventDefault();
        const sid = document.getElementById('songModal').dataset.sid;
        const title = document.getElementById('qs_title').value.trim();
        const artist = document.getElementById('qs_artist').value.trim();
        const key = document.getElementById('qs_key').value.trim();
        const link = document.getElementById('qs_link').value.trim();
        const notes = document.getElementById('qs_notes').value.trim();

        submitSong({ title, artist, sid, key, link, notes });
        document.getElementById('quickSongForm').reset();
        document.getElementById('songModal').classList.add('hidden');
        showToast('Song submitted! 🎵', 'success');
        if (selectedServiceId) openServicePanel(selectedServiceId);
    });
}

function openQuickSongModal(sid) {
    const services = getServices();
    const svc = services[sid];
    if (!svc) return;
    const d = new Date(svc.date);
    document.getElementById('songModal').dataset.sid = sid;
    document.getElementById('songModalSubtitle').textContent = formatDate(d) + ' – ' + (svc.type === 'sunday' ? 'Sunday Service' : 'Wednesday Service');
    document.getElementById('quickSongForm').reset();
    document.getElementById('songModal').classList.remove('hidden');
}

// ============================================================
// ADMIN VIEW
// ============================================================
function renderAdminView() {
    const { year, month } = adminMonth;
    document.getElementById('adminMonthLabel').textContent = `${MONTH_NAMES[month]} ${year}`;

    const services = getServicesForMonth(year, month);
    const avail = getAvailability();

    // Build availability overview table
    buildAdminAvailTable(services, avail);

    // Build members grid
    buildAdminMembersGrid();
}

function buildAdminAvailTable(services, avail) {
    const thead = document.getElementById('adminAvailHead');
    const tbody = document.getElementById('adminAvailBody');

    // Header: Name | service dates...
    thead.innerHTML = `<tr>
        <th>Member</th>
        ${services.map(svc => {
        const d = new Date(svc.date);
        return `<th class="service-col" data-sid="${svc.id}" title="Click to assign">
                <div style="font-weight:700">${MONTH_NAMES[d.getMonth()].slice(0, 3)} ${d.getDate()}</div>
                <div style="font-size:0.65rem;opacity:0.7">${svc.type === 'sunday' ? 'SUN' : 'WED'}</div>
            </th>`;
    }).join('')}
    </tr>`;

    // Click header to open assign modal
    if (currentUser.role === 'admin') {
        thead.querySelectorAll('.service-col').forEach(th => {
            th.addEventListener('click', () => {
                selectedServiceId = th.dataset.sid;
                const svc = getServices()[selectedServiceId];
                if (svc) openAssignModal(selectedServiceId);
            });
        });
    }

    // Rows: one per team member
    tbody.innerHTML = getAccounts().map(acc => {
        const memberAvail = avail[acc.username] || {};
        const cells = services.map(svc => {
            const status = memberAvail[svc.id] || 'unset';
            const isAssigned = svc.assigned && svc.assigned.includes(acc.username);
            const icon = { yes: '✓', no: '✕', maybe: '~', unset: '·' }[status];
            return `<td>
                <span class="avail-cell ${status}" title="${status}">${icon}</span>
                ${isAssigned ? '<span title="Assigned" style="color:var(--gold);font-size:0.7rem"> ★</span>' : ''}
            </td>`;
        }).join('');
        return `<tr><td style="font-weight:600;min-width:130px">${escHtml(acc.name)}<br><span style="font-size:0.7rem;color:var(--text-muted)">${escHtml(acc.position)}</span></td>${cells}</tr>`;
    }).join('');
}

function buildAdminMembersGrid() {
    const grid = document.getElementById('adminMembersGrid');
    grid.innerHTML = getAccounts().map(acc => {
        const initials = acc.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
        return `
            <div class="admin-member-card">
                <div class="admin-member-avatar">${initials}</div>
                <div class="admin-member-info">
                    <strong>${escHtml(acc.name)}</strong>
                    <span>${escHtml(acc.position)}</span>
                    <div class="role-badge ${acc.role}">${acc.role}</div>
                </div>
            </div>
        `;
    }).join('');
}

function initMemberForm() {
    const form = document.getElementById('addMemberForm');
    if (!form) return;
    form.addEventListener('submit', e => {
        e.preventDefault();
        const username = document.getElementById('mem_username').value.trim().toLowerCase();
        const name = document.getElementById('mem_name').value.trim();
        const position = document.getElementById('mem_position').value.trim();
        const role = document.getElementById('mem_role').value;
        const password = document.getElementById('mem_password').value;

        if (getAccounts().some(a => a.username === username)) {
            showToast('Username already exists!', 'error');
            return;
        }

        saveAccount({ username, name, position, role, password });
        form.reset();
        showToast(`Member "${name}" added!`, 'success');
        renderAdminView(); // Refresh list
    });
}

document.getElementById('adminPrevMonth').addEventListener('click', () => {
    let { year, month } = adminMonth;
    month--; if (month < 0) { month = 11; year--; }
    adminMonth = { year, month };
    renderAdminView();
});
document.getElementById('adminNextMonth').addEventListener('click', () => {
    let { year, month } = adminMonth;
    month++; if (month > 11) { month = 0; year++; }
    adminMonth = { year, month };
    renderAdminView();
});

// ============================================================
// UTILITIES
// ============================================================
function formatDate(d) {
    return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

function escHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

let toastTimer = null;
function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type} show`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.classList.remove('show'); }, 3000);
}

// ============================================================
// FIREBASE REAL-TIME LISTENERS
// ============================================================
function setupFirebaseListeners() {
    db.ref('services').on('value', snap => {
        _servicesCache = normalizeServices(snap.val() || {});
        if (currentUser) refreshCurrentView();
    });
    db.ref('availability').on('value', snap => {
        _availabilityCache = snap.val() || {};
        if (currentUser) refreshCurrentView();
    });
}

// Re-render whatever view the user is currently on
function refreshCurrentView() {
    if (activeView === 'dashboard') renderDashboard();
    else if (activeView === 'schedule') renderScheduleView();
    else if (activeView === 'availability') renderAvailabilityView();
    else if (activeView === 'songs') { populateServiceSelects(); renderSongsView(); }
    else if (activeView === 'admin') renderAdminView();
}

// ============================================================
// STARTUP
// ============================================================
async function init() {
    const loadOverlay = document.getElementById('loadOverlay');
    if (loadOverlay) loadOverlay.classList.add('visible');

    try {
        // Load initial snapshot from Firebase before showing the app
        const [svcSnap, availSnap] = await Promise.all([
            db.ref('services').get(),
            db.ref('availability').get()
        ]);
        _servicesCache     = normalizeServices(svcSnap.val()  || {});
        _availabilityCache = availSnap.val() || {};
    } catch (err) {
        console.error('Firebase initial load error:', err);
    }

    // Subscribe to real-time updates (fires on every change from any device)
    setupFirebaseListeners();

    if (loadOverlay) loadOverlay.classList.remove('visible');

    // Restore session if exists
    const session = getSession();
    if (session) {
        const acc = getAccounts().find(a => a.username === session.username);
        if (acc) {
            currentUser = acc;
            bootApp();
            return;
        }
    }

    initAuth();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
