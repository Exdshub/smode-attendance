/* ============================================
   SMODE ATTENDANCE - PLAYER APP
   Client-side JavaScript (LocalStorage Only)
   No Server/Database Required!
   ============================================ */

let currentUserSid = null;
const STORAGE_KEY = 'smode_attendance_data';
const USERS_STORAGE_KEY = 'smode_users_active';

// ============================================
// Data Storage Management (LocalStorage)
// ============================================

function getAllUsers() {
    const stored = localStorage.getItem(USERS_STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
}

function getActiveUsers() {
    const all = getAllUsers();
    return all.filter(user => user.isActive);
}

function saveAllUsers(users) {
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
    broadcastUpdate();
}

function addUser(userData) {
    const users = getAllUsers();
    const newUser = {
        id: `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        ign: String(userData.ign || ''),
        streamerMode: String(userData.streamerMode || ''),
        reason: String(userData.reason || ''),
        fbLink: String(userData.fbLink || ''),
        loginTime: new Date().toISOString(),
        isActive: true
    };
    
    console.log('Creating new user:', newUser);
    
    // Validate that all required fields are present
    if (!newUser.ign || !newUser.streamerMode || !newUser.reason || !newUser.fbLink) {
        throw new Error('Missing required user fields');
    }
    
    users.push(newUser);
    saveAllUsers(users);
    return newUser;
}

function removeUser(userId) {
    const users = getAllUsers();
    const user = users.find(u => u.id === userId);
    if (user) {
        user.isActive = false;
        user.logoutTime = new Date().toISOString();
        saveAllUsers(users);
    }
}

function broadcastUpdate() {
    // Trigger custom event for real-time updates
    window.dispatchEvent(new CustomEvent('attendanceUpdated'));
}

// ============================================
// LocalStorage Management
// ============================================

function showMessage(type, text) {
    console.log(`📢 Showing ${type} message:`, text);
    const successMsg = document.getElementById('successMessage');
    const errorMsg = document.getElementById('errorMessage');

    if (!successMsg || !errorMsg) {
        console.error('❌ Message elements not found in DOM');
        alert(text); // Fallback to alert
        return;
    }

    if (type === 'success') {
        const textElement = successMsg.querySelector('.message-text');
        if (textElement) {
            textElement.textContent = text;
        }
        successMsg.classList.remove('hidden');
        errorMsg.classList.add('hidden');
        console.log('✓ Success message shown');
        setTimeout(() => {
            successMsg.classList.add('hidden');
        }, 5000);
    } else if (type === 'error') {
        const textElement = errorMsg.querySelector('.message-text');
        if (textElement) {
            textElement.textContent = text;
        }
        errorMsg.classList.remove('hidden');
        successMsg.classList.add('hidden');
        console.log('✓ Error message shown');
        setTimeout(() => {
            errorMsg.classList.add('hidden');
        }, 5000);
    }
}

function formatTime(date) {
    const d = new Date(date);
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const seconds = String(d.getSeconds()).padStart(2, '0');
    return `${hours}:${minutes}:${seconds}`;
}

function getSessionDuration(loginTime) {
    const now = new Date();
    const login = new Date(loginTime);
    const diff = now - login;
    const seconds = Math.floor((diff / 1000) % 60);
    const minutes = Math.floor((diff / (1000 * 60)) % 60);
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    
    if (hours > 0) return `${hours}h ${minutes}m`;
    if (minutes > 0) return `${minutes}m ${seconds}s`;
    return `${seconds}s`;
}

// ============================================
// Local Storage Management
// ============================================

function saveUserSession(data) {
    localStorage.setItem('smode_user_session', JSON.stringify({
        ...data,
        timestamp: new Date().toISOString()
    }));
    currentUserSid = data.id;
}

function getUserSession() {
    const stored = localStorage.getItem('smode_user_session');
    return stored ? JSON.parse(stored) : null;
}

function clearUserSession() {
    localStorage.removeItem('smode_user_session');
    currentUserSid = null;
}

// ============================================
// Real-time Updates (Using Custom Events)
// ============================================

function setupAttendanceListener() {
    window.addEventListener('attendanceUpdated', () => {
        const activeUsers = getActiveUsers();
        updateAttendanceList(activeUsers);
    });

    // Listen to storage changes from other tabs
    window.addEventListener('storage', (e) => {
        if (e.key === USERS_STORAGE_KEY) {
            const activeUsers = getActiveUsers();
            updateAttendanceList(activeUsers);
        }
    });
}

// ============================================
// Attendance List Management
// ============================================

function updateAttendanceList(users) {
    const tbody = document.getElementById('attendanceBody');
    const emptyState = document.getElementById('emptyState');

    tbody.innerHTML = '';

    if (!users || users.length === 0) {
        emptyState.classList.remove('hidden');
        return;
    }

    emptyState.classList.add('hidden');

    users.forEach(user => {
        const row = document.createElement('tr');
        const loginTime = new Date(user.loginTime);
        const formattedTime = loginTime.toLocaleString();

        row.innerHTML = `
            <td><strong>${escapeHtml(user.ign)}</strong></td>
            <td>${escapeHtml(user.streamerMode)}</td>
            <td>${escapeHtml(user.reason)}</td>
            <td>
                <a href="${escapeHtml(user.fbLink)}" target="_blank" rel="noopener noreferrer" class="fb-link">
                    View Profile
                </a>
            </td>
            <td>${formattedTime}</td>
            <td>
                ${currentUserSid === user.id ? `<button class="action-btn btn-log-out" data-user-id="${user.id}">Log Out</button>` : ''}
            </td>
        `;

        tbody.appendChild(row);
    });

    // Add event listeners to logout buttons
    document.querySelectorAll('.btn-log-out').forEach(btn => {
        btn.addEventListener('click', handleLogout);
    });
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

// ============================================
// Form Handling
// ============================================

async function handleLogin(e) {
    e.preventDefault();
    console.log('🔐 Login attempt started');

    const ign = document.getElementById('ign').value.trim();
    const streamerMode = document.getElementById('streamerMode').value.trim();
    const reason = document.getElementById('reason').value.trim();
    const fbLink = document.getElementById('fbLink').value.trim();

    console.log('Form data:', { ign, streamerMode, reason, fbLink });

    if (!ign) {
        showMessage('error', '❌ IGN is required');
        console.error('Missing IGN');
        return;
    }
    if (!streamerMode) {
        showMessage('error', '❌ Streamer Mode is required');
        console.error('Missing Streamer Mode');
        return;
    }
    if (!reason) {
        showMessage('error', '❌ Please select a Reason');
        console.error('Missing Reason');
        return;
    }
    if (!fbLink) {
        showMessage('error', '❌ Facebook Link is required');
        console.error('Missing Facebook Link');
        return;
    }

    try {
        console.log('Adding user to localStorage...');
        const newUser = addUser({
            ign,
            streamerMode,
            reason,
            fbLink
        });
        console.log('User added:', newUser);

        console.log('Saving user session...');
        saveUserSession(newUser);
        console.log('Session saved');

        showMessage('success', `✅ Welcome ${ign}! You are now logged into Smode`);

        // Reset form
        document.getElementById('loginForm').reset();
        console.log('Form reset');

        // Update local UI
        const activeUsers = getActiveUsers();
        console.log('Active users:', activeUsers);
        updateAttendanceList(activeUsers);

        console.log('✅ Login successful!');

    } catch (error) {
        console.error('❌ Login error occurred:', error);
        console.error('Error details:', {
            message: error.message,
            stack: error.stack
        });
        showMessage('error', `❌ Login failed: ${error.message}`);
    }
}

// ============================================
// Logout Handling
// ============================================

async function handleLogout(e) {
    e.preventDefault();
    
    const session = getUserSession();
    if (!session) {
        showMessage('error', 'No active session found');
        return;
    }

    try {
        removeUser(session.id);
        clearUserSession();
        showMessage('success', 'You have been logged out');

        // Update local UI
        const activeUsers = getActiveUsers();
        updateAttendanceList(activeUsers);

    } catch (error) {
        console.error('Logout error:', error);
        showMessage('error', 'Logout failed');
    }
}

// ============================================
// Load Attendance List
// ============================================

function loadAttendanceList() {
    const activeUsers = getActiveUsers();
    updateAttendanceList(activeUsers);
}

// ============================================
// Admin Login Modal
// ============================================

function setupAdminModal() {
    const modal = document.getElementById('adminLoginModal');
    const adminLink = document.querySelector('a[href="#admin-login"]');

    if (adminLink) {
        adminLink.addEventListener('click', (e) => {
            e.preventDefault();
            modal.classList.remove('hidden');
        });
    }

    const closeBtn = modal.querySelector('.modal-close');
    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            modal.classList.add('hidden');
        });
    }

    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.classList.add('hidden');
        }
    });

    const form = document.getElementById('adminLoginForm');
    if (form) {
        form.addEventListener('submit', (e) => {
            e.preventDefault();

            const username = document.getElementById('adminUsername').value;
            const password = document.getElementById('adminPassword').value;

            // Check admin credentials (stored in localStorage)
            const defaultUsername = 'admin';
            const defaultPassword = 'admin123';

            if (username === defaultUsername && password === defaultPassword) {
                localStorage.setItem('admin_token', 'admin_' + Date.now());
                window.location.href = './admin-dashboard.html';
            } else {
                showMessage('error', 'Invalid admin credentials');
            }
        });
    }
}

// ============================================
// Initialization
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    // Check if localStorage is available
    try {
        const test = '__storage_test__';
        localStorage.setItem(test, test);
        localStorage.removeItem(test);
        console.log('✓ localStorage is available');
    } catch (e) {
        console.error('❌ localStorage is NOT available:', e);
        showMessage('error', '❌ Browser storage is disabled. Please enable it.');
    }

    // Setup form
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        console.log('✓ Login form found');
        loginForm.addEventListener('submit', handleLogin);
    } else {
        console.error('❌ Login form NOT found');
    }

    // Setup admin modal
    setupAdminModal();

    // Setup attendance listener for real-time updates
    setupAttendanceListener();

    // Load initial attendance list
    loadAttendanceList();

    // Refresh attendance every 2 seconds
    setInterval(loadAttendanceList, 2000);

    // Check if user was previously logged in
    const session = getUserSession();
    if (session) {
        currentUserSid = session.id;
        console.log('Found previous session:', session);
    }

    console.log('✓ SMODE Attendance Client Ready (LocalStorage Mode)');
});

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    // Nothing to clean up in localStorage mode
});

// ============================================
// DEBUG: Manual Test Function
// ============================================

window.testLogin = function() {
    console.log('🧪 Running manual login test...');
    
    // Simulate form data
    const testData = {
        ign: 'TestPlayer',
        streamerMode: 'il7laF0ek3n(streamer mode)',
        reason: 'Casual',
        fbLink: 'https://facebook.com/test'
    };
    
    console.log('Test data:', testData);
    
    try {
        const newUser = addUser(testData);
        console.log('✓ User added:', newUser);
        
        saveUserSession(newUser);
        console.log('✓ Session saved');
        
        const activeUsers = getActiveUsers();
        console.log('✓ Active users:', activeUsers);
        
        updateAttendanceList(activeUsers);
        console.log('✓ Attendance list updated');
        
        console.log('✅ Manual test PASSED!');
        return true;
    } catch (error) {
        console.error('❌ Manual test FAILED:', error);
        return false;
    }
};

console.log('💡 DEBUG: To test login manually, type: testLogin()');
