/**
 * Shared API helper for the FC Computer Collegiate Dashboard frontend.
 * Handles the backend base URL, JWT storage, and a fetch wrapper that
 * automatically attaches the Authorization header and normalizes errors.
 */
const API_BASE_URL = 'http://localhost:5000/api';

const TokenStore = {
  get: () => localStorage.getItem('fccc_token'),
  set: (token) => localStorage.setItem('fccc_token', token),
  clear: () => localStorage.removeItem('fccc_token'),
};

const UserStore = {
  get: () => {
    const raw = localStorage.getItem('fccc_user');
    return raw ? JSON.parse(raw) : null;
  },
  set: (user) => localStorage.setItem('fccc_user', JSON.stringify(user)),
  clear: () => localStorage.removeItem('fccc_user'),
};

/**
 * Core request wrapper. Throws an Error with a readable message on failure
 * so callers can just try/catch and show err.message to the user.
 */
async function apiRequest(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth) {
    const token = TokenStore.get();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (networkErr) {
    throw new Error('Cannot reach the server. Check your connection or that the API is running.');
  }

  let data = {};
  try {
    data = await response.json();
  } catch (_) {
    // No JSON body (e.g. 204) — leave data as {}
  }

  if (response.status === 401) {
    // Token missing/expired/invalid — force back to login
    TokenStore.clear();
    UserStore.clear();
    if (!window.location.pathname.endsWith('login.html')) {
      window.location.href = 'login.html';
    }
  }

  if (!response.ok) {
    throw new Error(data.message || `Request failed with status ${response.status}`);
  }

  return data;
}

/** Guards a page so only a logged-in user with the right role can view it. */
function requireRole(expectedRole) {
  const token = TokenStore.get();
  const user = UserStore.get();
  if (!token || !user) {
    window.location.href = 'login.html';
    return null;
  }
  if (user.role !== expectedRole) {
    // Logged in, but wrong dashboard — send them to the correct one.
    window.location.href = user.role === 'admin' ? 'admin-dashboard.html' : 'teacher-dashboard.html';
    return null;
  }
  return user;
}

function logout() {
  TokenStore.clear();
  UserStore.clear();
  window.location.href = 'login.html';
}
