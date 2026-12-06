// Check authentication state and setup shared navigation on page load
document.addEventListener('DOMContentLoaded', () => {
    let token = localStorage.getItem('token');
    let user = typeof getStoredUser === 'function' ? getStoredUser() : null;

    // Validate JWT expiration client-side so expired sessions don't fail silently
    if (token && typeof isTokenExpired === 'function' && isTokenExpired(token)) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        token = null;
        user = null;
    }

    const protectedPages = ['/dashboard.html', '/report.html', '/admin.html'];
    const publicAuthPages = ['/login.html', '/register.html', '/reset-password.html'];
    const currentPath = window.location.pathname;

    if (protectedPages.includes(currentPath) && (!token || !user)) {
        window.location.href = '/login.html';
        return;
    }

    if (publicAuthPages.includes(currentPath) && token && user) {
        window.location.href = user.role === 'admin' ? '/admin.html' : '/dashboard.html';
        return;
    }

    // Role Guard for admin
    if (currentPath === '/admin.html' && user && user.role !== 'admin') {
        window.location.href = '/dashboard.html';
        return;
    }

    // Update landing page navigation if already signed in
    if ((currentPath === '/' || currentPath === '/index.html') && token && user) {
        const navLinks = document.querySelector('.nav-links');
        const targetPage = user.role === 'admin' ? '/admin.html' : '/dashboard.html';
        const targetLabel = user.role === 'admin' ? 'Admin Panel' : 'Dashboard';
        if (navLinks) {
            navLinks.innerHTML = `
                <a href="/public-stats.html" class="btn btn-outline" style="border: none;">Public Stats</a>
                <a href="${targetPage}" class="btn btn-primary">${targetLabel}</a>
                <a href="#" id="logoutBtn" class="btn btn-outline">Logout</a>
            `;
        }
        const heroCta = document.getElementById('heroActions');
        if (heroCta) {
            heroCta.innerHTML = `
                <a href="${targetPage}" class="btn btn-primary" style="padding: 1rem 2rem; font-size: 1.1rem;">Go to ${targetLabel}</a>
                <a href="/public-stats.html" class="btn btn-outline" style="padding: 1rem 2rem; font-size: 1.1rem;">Public Stats</a>
            `;
        }
    }

    // Update UI user greeting
    const userNameElement = document.getElementById('userName');
    if (user && userNameElement) {
        userNameElement.textContent = `Hello, ${user.username}`;
    }

    // Logout handler
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '/login.html';
        });
    }

    // Mobile navbar hamburger toggle
    const navToggle = document.getElementById('navToggle');
    const navLinksEl = document.querySelector('.nav-links');
    if (navToggle && navLinksEl) {
        navToggle.addEventListener('click', () => {
            const isOpen = navLinksEl.classList.toggle('open');
            navToggle.setAttribute('aria-expanded', String(isOpen));
        });
    }
});
