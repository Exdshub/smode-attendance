/* ============================================
   SMODE ATTENDANCE - ADMIN DASHBOARD
   Client-side Admin JavaScript (LocalStorage Only)
   No Server/Database Required!
   ============================================ */

// LocalStorage Keys
const USERS_STORAGE_KEY = 'smode_users_active';
let allUsers = [];
let allHistory = [];
let filterText = '';

// ============================================
// Authentication Check
// ============================================

function checkAdminAuth() {
    const token = localStorage.getItem('admin_token');
    if (!token) {
        window.location.href = './index.html';
        return false;
    }
    return token;
}

// ============================================
// Data Management (LocalStorage)
// ============================================

function getAllUsersData() {
    const stored = localStorage.getItem(USERS_STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
}

function getActiveUsersData() {
    const all = getAllUsersData();
    return all.filter(user => user.isActive);
}

function getSessionHistory() {
    const all = getAllUsersData();
    return all.filter(user => !user.isActive).slice(-50).reverse();
}

function saveUsersData(users) {
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
    broadcastAdminUpdate();
}

function broadcastAdminUpdate() {
    window.dispatchEvent(new CustomEvent('adminDataUpdated'));
}

function removeUserData(userId) {
    const users = getAllUsersData();
    const user = users.find(u => u.id === userId);
    if (user) {
        user.isActive = false;
        user.logoutTime = new Date().toISOString();
        saveUsersData(users);
    }
}

// ============================================
// Real-time Updates (Using Custom Events)
// ============================================

function setupAdminDataListener() {
    window.addEventListener('adminDataUpdated', () => {
        loadActiveUsers();
        loadSessionHistory();
    });

    // Listen to storage changes from other tabs
    window.addEventListener('storage', (e) => {
        if (e.key === USERS_STORAGE_KEY) {
            loadActiveUsers();
            loadSessionHistory();
        }
    });
}

// ============================================
// Utility Functions
// ============================================

function formatTime(date) {
    const d = new Date(date);
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
}

function formatFullDateTime(dateString) {
    const d = new Date(dateString);
    return d.toLocaleString();
}

function calculateDuration(startTime, endTime) {
    if (!endTime) {
        const now = new Date();
        endTime = now.toISOString();
    }

    const start = new Date(startTime);
    const end = new Date(endTime);
    const diff = end - start;

    const seconds = Math.floor((diff / 1000) % 60);
    const minutes = Math.floor((diff / (1000 * 60)) % 60);
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);

    if (hours > 0) return `${hours}h ${minutes}m`;
    if (minutes > 0) return `${minutes}m ${seconds}s`;
    return `${seconds}s`;
}

function escapeHtml(text) {
    // Handle undefined, null, or non-string values
    if (!text || typeof text !== 'string') {
        console.warn('escapeHtml received non-string value:', text);
        return String(text || '');
    }
    
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
}

function updateTimestamps() {
    document.getElementById('lastUpdate').textContent = 'Just now';
}

// ============================================
// Data Loading (LocalStorage)
// ============================================

function loadActiveUsers() {
    allUsers = getActiveUsersData();
    displayUsers(filterUsers(allUsers));
    updateStats();
}

function loadSessionHistory() {
    allHistory = getSessionHistory();
    displayHistory(allHistory);
}

// ============================================
// Filter & Display Users
// ============================================

function filterUsers(users) {
    if (!filterText.trim()) {
        return users;
    }

    const search = filterText.toLowerCase();
    return users.filter(user => 
        user.ign.toLowerCase().includes(search) ||
        user.streamerMode.toLowerCase().includes(search) ||
        user.reason.toLowerCase().includes(search)
    );
}

function displayUsers(users) {
    const tbody = document.getElementById('adminUsersBody');
    const emptyState = document.getElementById('adminEmptyState');
    const count = document.getElementById('activeCount');

    count.textContent = users.length;

    tbody.innerHTML = '';

    if (users.length === 0) {
        emptyState.classList.remove('hidden');
        return;
    }

    emptyState.classList.add('hidden');

    users.forEach(user => {
        const row = document.createElement('tr');
        const loginTime = new Date(user.loginTime);
        const duration = calculateDuration(user.loginTime);

        row.innerHTML = `
            <td><strong>${escapeHtml(user.ign)}</strong></td>
            <td>${escapeHtml(user.streamerMode)}</td>
            <td>${escapeHtml(user.reason)}</td>
            <td>
                <a href="${escapeHtml(user.fbLink)}" target="_blank" rel="noopener noreferrer" class="fb-link">
                    View
                </a>
            </td>
            <td>${formatFullDateTime(user.loginTime)}</td>
            <td>${duration}</td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn btn-remove" data-user-id="${user.id}" onclick="confirmRemoveUser('${user.id}', '${escapeHtml(user.ign)}')">
                        Force Logout
                    </button>
                </div>
            </td>
        `;

        tbody.appendChild(row);
    });

    updateTimestamps();
}

// ============================================
// Display History
// ============================================

function displayHistory(history) {
    const tbody = document.getElementById('historyBody');
    const emptyState = document.getElementById('historyEmptyState');

    tbody.innerHTML = '';

    if (history.length === 0) {
        emptyState.classList.remove('hidden');
        return;
    }

    emptyState.classList.add('hidden');

    history.forEach(entry => {
        const row = document.createElement('tr');
        const duration = calculateDuration(entry.loginTime, entry.logoutTime);

        row.innerHTML = `
            <td><strong>${escapeHtml(entry.ign)}</strong></td>
            <td>${escapeHtml(entry.streamerMode)}</td>
            <td>${escapeHtml(entry.reason)}</td>
            <td>${formatFullDateTime(entry.loginTime)}</td>
            <td>${entry.logoutTime ? formatFullDateTime(entry.logoutTime) : 'Active'}</td>
            <td>${duration}</td>
        `;

        tbody.appendChild(row);
    });
}

// ============================================
// User Management (LocalStorage)
// ============================================

function removeUser(userId) {
    removeUserData(userId);
    loadActiveUsers();
    closeConfirmModal();
}

function confirmRemoveUser(userId, userName) {
    const modal = document.getElementById('confirmModal');
    const message = document.getElementById('confirmMessage');
    
    message.textContent = `Are you sure you want to force logout ${userName}?`;
    modal.classList.remove('hidden');

    const confirmBtn = document.getElementById('confirmYes');
    const cancelBtn = document.getElementById('confirmNo');

    confirmBtn.onclick = () => {
        removeUser(userId);
    };

    cancelBtn.onclick = () => {
        modal.classList.add('hidden');
    };
}

function closeConfirmModal() {
    document.getElementById('confirmModal').classList.add('hidden');
}

// ============================================
// Stats Management (LocalStorage)
// ============================================

function updateStats() {
    document.getElementById('activeCount').textContent = allUsers.length;
    
    const allData = getAllUsersData();
    const totalSessions = allData.length;
    document.getElementById('totalSessions').textContent = totalSessions;
}

// ============================================
// Search Functionality
// ============================================

function setupSearch() {
    const searchInput = document.getElementById('searchUsers');
    
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            filterText = e.target.value;
            displayUsers(filterUsers(allUsers));
        });
    }
}

// ============================================
// Event Listeners Setup
// ============================================

function setupEventListeners() {
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('admin_token');
            window.location.href = './index.html';
        });
    }

    const refreshBtn = document.getElementById('refreshBtn');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', () => {
            loadActiveUsers();
            loadSessionHistory();
        });
    }
}

// ============================================
// Modal Cleanup
// ============================================

document.addEventListener('click', (e) => {
    const modal = document.getElementById('confirmModal');
    if (e.target === modal) {
        closeConfirmModal();
    }
});

// ============================================
// Initialization
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    // Check authentication
    if (!checkAdminAuth()) {
        return;
    }

    // Setup event listeners
    setupEventListeners();
    setupSearch();

    // Setup data listener for real-time updates
    setupAdminDataListener();

    // Load initial data
    loadActiveUsers();
    loadSessionHistory();

    // Refresh data every 3 seconds for real-time feel
    setInterval(() => {
        loadActiveUsers();
        loadSessionHistory();
    }, 3000);

    // Update time displays every second
    setInterval(updateTimestamps, 1000);

    console.log('✓ SMODE Admin Dashboard Ready (LocalStorage Mode)');
});

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    // Nothing to clean up in localStorage mode
});
