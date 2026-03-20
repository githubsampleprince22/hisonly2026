/* =====================================================
   HISONLY Worship Team – worship-team.js
   Reads shared data from schedule-app localStorage:
     ho_accounts  → team members
     ho_services  → upcoming services & songs
   ===================================================== */

// =====================================================
// DEFAULT ACCOUNTS (same list as schedule-app.js)
// Used as fallback when ho_accounts is empty
// =====================================================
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

// =====================================================
// LOCALSTORAGE HELPERS (mirrors schedule-app.js)
// =====================================================
function lsLoad(key, fallback = null) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch { return fallback; }
}

/**
 * Returns the full team from localStorage (ho_accounts).
 * Falls back to DEFAULT_ACCOUNTS if nothing is stored yet.
 */
function getTeamAccounts() {
    const custom = lsLoad('ho_accounts', []);
    return [...DEFAULT_ACCOUNTS, ...custom];
}

/** Returns all services stored by the schedule app. */
function getServices() {
    return lsLoad('ho_services', {});
}

// =====================================================
// POSITION → CATEGORY MAPPING
// Maps schedule-app position labels to worship-team categories
// =====================================================
const LEADER_POSITIONS = [
    'Worship Leader', 'Asst. Worship Leader', 'Youth Worship Coord.',
    'Vocal Director', 'Creative Director'
];
const MULTIMEDIA_KEYWORDS = ['video', 'videograph', 'graphic', 'sound', 'light', 'tech', 'multimedia', 'media'];
const MUSICIAN_KEYWORDS = ['guitar', 'bass', 'drum', 'key', 'piano', 'violin', 'percuss', 'instrument', 'musician'];
const SINGER_KEYWORDS = ['vocal', 'tenor', 'soprano', 'alto', 'baritone', 'singer', 'choir'];

function positionToCategory(position) {
    const p = position.toLowerCase();
    if (LEADER_POSITIONS.some(l => l.toLowerCase() === position.toLowerCase())) return 'leadership';
    if (MULTIMEDIA_KEYWORDS.some(k => p.includes(k))) return 'multimedia';
    if (MUSICIAN_KEYWORDS.some(k => p.includes(k))) return 'musicians';
    if (SINGER_KEYWORDS.some(k => p.includes(k))) return 'singers';
    return 'members'; // catch-all
}

// =====================================================
// DERIVED TEAM DATA (built from schedule-app accounts)
// =====================================================
function buildTeamData() {
    const accounts = getTeamAccounts();
    const leaders = [];
    const members = [];

    accounts.forEach((acc, i) => {
        const category = positionToCategory(acc.position);
        const entry = {
            id: acc.username,
            name: acc.name,
            role: acc.position,
            category,
            email: `${acc.username}@hisonly.com`,
            phone: '+63 912 345 0000',
            bio: `${acc.name} serves as ${acc.position} for the HISONLY worship team.`,
            ministry: `Serving as ${acc.position} for Sunday and Wednesday services.`
        };

        if (category === 'leadership') {
            leaders.push(entry);
        } else {
            members.push(entry);
        }
    });

    return { leaders, members };
}

// =====================================================
// STATE
// =====================================================
const state = {
    currentCategory: null,
    selectedMember: null,
    leadersRevealed: false,
    teamRevealed: false
};

// =====================================================
// RENDER: LEADERSHIP
// =====================================================
function renderLeadership() {
    const { leaders } = buildTeamData();
    const leadershipGrid = document.getElementById('leadershipGrid');
    leadershipGrid.innerHTML = '';

    if (leaders.length === 0) {
        leadershipGrid.innerHTML = '<p style="opacity:.6;text-align:center">No leaders found.</p>';
        return;
    }

    leaders.forEach((leader, index) => {
        const card = document.createElement('div');
        card.className = 'leader-card';
        card.style.animationDelay = `${index * 0.1}s`;
        card.onclick = () => openMemberModal(leader);

        card.innerHTML = `
            <div class="leader-image">
                <img src="https://api.dicebear.com/7.x/avataaars/svg?seed=${leader.id}" alt="${leader.name}">
            </div>
            <div class="leader-info">
                <h3 class="leader-name">${leader.name}</h3>
                <p class="leader-role">${leader.role}</p>
            </div>
        `;
        leadershipGrid.appendChild(card);
    });
}

// =====================================================
// RENDER: TEAM MEMBERS
// =====================================================
function renderTeamMembers() {
    const { members } = buildTeamData();
    const teamGrid = document.getElementById('teamGrid');
    teamGrid.innerHTML = '';

    members.forEach((member, index) => {
        const card = document.createElement('div');
        card.className = 'member-card hidden';
        card.dataset.category = member.category;
        card.style.animationDelay = `${index * 0.05}s`;
        card.onclick = () => openMemberModal(member);

        card.innerHTML = `
            <div class="member-image">
                <img src="https://api.dicebear.com/7.x/avataaars/svg?seed=${member.id}" alt="${member.name}">
            </div>
            <div class="member-info">
                <h3 class="member-name">${member.name}</h3>
                <p class="member-role">${member.role}</p>
                <span class="member-category">${member.category}</span>
            </div>
        `;
        teamGrid.appendChild(card);
    });
}

// =====================================================
// FILTER
// =====================================================
function filterTeamMembers(category) {
    state.currentCategory = category;
    state.teamRevealed = true;

    document.querySelectorAll('.member-card').forEach(card => {
        if (category === 'all' || card.dataset.category === category) {
            card.classList.remove('hidden');
        } else {
            card.classList.add('hidden');
        }
    });

    document.querySelectorAll('.category-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.category === category);
    });
}

// =====================================================
// REVEAL LEADERSHIP TOGGLE
// =====================================================
function revealLeadership() {
    const leadershipSection = document.getElementById('leadershipSection');
    const revealBtn = document.getElementById('revealLeadersBtn');

    if (!state.leadersRevealed) {
        leadershipSection.classList.remove('hidden');
        revealBtn.textContent = 'Hide Leadership Team';
        revealBtn.querySelector('svg').style.transform = 'rotate(180deg)';
        state.leadersRevealed = true;
        leadershipSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
        leadershipSection.classList.add('hidden');
        revealBtn.innerHTML = `
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                <circle cx="9" cy="7" r="4"></circle>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
            </svg>
            View Our Leadership Team
        `;
        state.leadersRevealed = false;
    }
}

// =====================================================
// RENDER: UPCOMING SERVICES (from schedule-app data)
// =====================================================
function renderUpcomingServices() {
    const container = document.getElementById('upcomingServicesGrid');
    if (!container) return;

    const services = getServices();
    const accounts = getTeamAccounts();
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const upcoming = Object.values(services)
        .map(s => ({ ...s, _d: new Date(s.date) }))
        .filter(s => s._d >= today)
        .sort((a, b) => a._d - b._d)
        .slice(0, 4);

    if (upcoming.length === 0) {
        container.innerHTML = '<div class="wt-no-data">No upcoming services scheduled yet. Open the Schedule Hub to set them up.</div>';
        return;
    }

    const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    container.innerHTML = upcoming.map(svc => {
        const d = svc._d;
        const assignedNames = (svc.assigned || []).map(un => {
            const acc = accounts.find(a => a.username === un);
            return acc ? acc.name.split(' ')[0] : un;
        });
        const songCount = (svc.songs || []).length;

        return `
            <div class="wt-service-tile ${svc.type}">
                <div class="wt-service-date-badge">
                    <span class="wt-day">${d.getDate()}</span>
                    <span class="wt-mon">${MONTH_NAMES[d.getMonth()]}</span>
                </div>
                <div class="wt-service-info">
                    <span class="wt-service-tag ${svc.type}">${svc.type === 'sunday' ? '☀ Sunday Service' : '🌙 Wednesday Service'}</span>
                    <div class="wt-assigned">
                        ${assignedNames.length
                ? '👥 ' + assignedNames.slice(0, 3).join(', ') + (assignedNames.length > 3 ? ` +${assignedNames.length - 3}` : '')
                : '<span style="opacity:.55">No ministers assigned yet</span>'}
                    </div>
                    <div class="wt-song-count">🎵 ${songCount} song${songCount !== 1 ? 's' : ''} submitted</div>
                </div>
            </div>
        `;
    }).join('');
}

// =====================================================
// RENDER: RECENT SONGS (from schedule-app data)
// =====================================================
function renderRecentSongs() {
    const container = document.getElementById('recentSongsGrid');
    if (!container) return;

    const services = getServices();
    const allSongs = [];

    Object.values(services).forEach(svc => {
        (svc.songs || []).forEach(song => allSongs.push({ ...song, _svcDate: svc.date }));
    });

    allSongs.sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));
    const recent = allSongs.slice(0, 6);

    if (recent.length === 0) {
        container.innerHTML = '<div class="wt-no-data">No songs submitted yet. Log into the Schedule Hub to add songs.</div>';
        return;
    }

    container.innerHTML = recent.map(song => `
        <div class="wt-song-item">
            <div class="wt-song-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M9 18V5l12-2v13"/>
                    <circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>
                </svg>
            </div>
            <div class="wt-song-info">
                <strong>${escHtmlWT(song.title)}${song.key ? ` <span class="wt-song-key">(${escHtmlWT(song.key)})</span>` : ''}</strong>
                <span>${escHtmlWT(song.artist || '–')}</span>
            </div>
            ${song.link ? `<a class="wt-song-link" href="${escHtmlWT(song.link)}" target="_blank" rel="noopener">Listen ↗</a>` : ''}
        </div>
    `).join('');
}

// =====================================================
// MODAL
// =====================================================
function openMemberModal(member) {
    state.selectedMember = member;
    const modal = document.getElementById('memberModal');
    const modalBody = document.getElementById('modalBody');

    modalBody.innerHTML = `
        <div class="modal-header-section">
            <div class="modal-image">
                <img src="https://api.dicebear.com/7.x/avataaars/svg?seed=${member.id}" alt="${member.name}">
            </div>
            <h2 class="modal-name">${member.name}</h2>
            <p class="modal-role">${member.role}</p>
            <span class="modal-category">${member.category}</span>
        </div>

        <div class="modal-details">
            <div class="detail-item">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                    <polyline points="22,6 12,13 2,6"></polyline>
                </svg>
                <div class="detail-content">
                    <h4>Email</h4>
                    <p>${member.email}</p>
                </div>
            </div>
            <div class="detail-item">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
                </svg>
                <div class="detail-content">
                    <h4>Phone</h4>
                    <p>${member.phone}</p>
                </div>
            </div>
            <div class="detail-item">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                    <circle cx="12" cy="7" r="4"></circle>
                </svg>
                <div class="detail-content">
                    <h4>About</h4>
                    <p>${member.bio}</p>
                </div>
            </div>
            <div class="detail-item">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M12 2L2 7l10 5 10-5-10-5z"></path>
                    <path d="M2 17l10 5 10-5"></path>
                    <path d="M2 12l10 5 10-5"></path>
                </svg>
                <div class="detail-content">
                    <h4>Ministry</h4>
                    <p>${member.ministry}</p>
                </div>
            </div>
        </div>
    `;

    modal.classList.add('active');
}

function closeMemberModal() {
    document.getElementById('memberModal').classList.remove('active');
    state.selectedMember = null;
}

// =====================================================
// UTILITY
// =====================================================
function escHtmlWT(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// =====================================================
// MEMBER COUNT BADGE
// =====================================================
function renderMemberCount() {
    const el = document.getElementById('teamMemberCount');
    if (!el) return;
    const total = getTeamAccounts().length;
    el.textContent = `${total} member${total !== 1 ? 's' : ''}`;
}

// =====================================================
// EVENT LISTENERS
// =====================================================
function initializeEventListeners() {
    const revealLeadersBtn = document.getElementById('revealLeadersBtn');
    if (revealLeadersBtn) {
        revealLeadersBtn.addEventListener('click', revealLeadership);
    }

    document.querySelectorAll('.category-btn').forEach(btn => {
        btn.addEventListener('click', () => filterTeamMembers(btn.dataset.category));
    });

    document.getElementById('closeModal').addEventListener('click', closeMemberModal);
    document.getElementById('memberModal').addEventListener('click', e => {
        if (e.target.id === 'memberModal') closeMemberModal();
    });

    document.addEventListener('keydown', e => {
        if (document.getElementById('memberModal').classList.contains('active') && e.key === 'Escape') {
            closeMemberModal();
        }
    });
}

// =====================================================
// INIT
// =====================================================
function init() {
    renderLeadership();
    renderTeamMembers();
    renderMemberCount();
    renderUpcomingServices();
    renderRecentSongs();
    initializeEventListeners();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
