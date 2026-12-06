const CONFIG = {
    API_BASE_URL: '' // Empty string for relative paths
};

function getApiUrl(endpoint) {
    return CONFIG.API_BASE_URL + endpoint;
}

function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function getStoredUser() {
    try {
        const raw = localStorage.getItem('user');
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

function isTokenExpired(token) {
    if (!token || typeof token !== 'string') return true;
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    try {
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const json = decodeURIComponent(
            atob(base64)
                .split('')
                .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                .join('')
        );
        const payload = JSON.parse(json);
        if (!payload || typeof payload.exp !== 'number') return false;
        return Date.now() >= payload.exp * 1000;
    } catch {
        return true;
    }
}

function clearSessionAndRedirect(target = '/login.html') {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = target;
}
