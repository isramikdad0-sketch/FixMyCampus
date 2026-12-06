const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');

if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const submitBtn = loginForm.querySelector('button[type="submit"]');
        const email = document.getElementById('email').value.trim();
        const password = document.getElementById('password').value;

        submitBtn.disabled = true;
        const originalText = submitBtn.textContent;
        submitBtn.textContent = 'Logging in...';

        try {
            const res = await fetch(getApiUrl('/api/auth/login'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });

            const data = await res.json();

            if (res.ok) {
                localStorage.setItem('token', data.token);
                localStorage.setItem('user', JSON.stringify({
                    userId: data.userId,
                    username: data.username,
                    role: data.role
                }));

                if (data.role === 'admin') {
                    window.location.href = '/admin.html';
                } else {
                    window.location.href = '/dashboard.html';
                }
            } else {
                alert(data.message || 'Login failed');
                submitBtn.disabled = false;
                submitBtn.textContent = originalText;
            }
        } catch (err) {
            console.error(err);
            alert('An error occurred while connecting to the server');
            submitBtn.disabled = false;
            submitBtn.textContent = originalText;
        }
    });
}

if (registerForm) {
    const roleSelect = document.getElementById('role');
    const adminCodeGroup = document.getElementById('adminCodeGroup');
    const adminCodeInput = document.getElementById('adminCode');
    const toggleAdminCode = document.getElementById('toggleAdminCode');

    if (toggleAdminCode && adminCodeInput) {
        toggleAdminCode.addEventListener('change', () => {
            adminCodeInput.type = toggleAdminCode.checked ? 'text' : 'password';
        });
    }

    roleSelect.addEventListener('change', () => {
        if (roleSelect.value === 'admin') {
            adminCodeGroup.style.display = 'block';
            adminCodeInput.required = true;
        } else {
            adminCodeGroup.style.display = 'none';
            adminCodeInput.required = false;
        }
    });

    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const submitBtn = registerForm.querySelector('button[type="submit"]');
        const username = document.getElementById('username').value.trim();
        const email = document.getElementById('email').value.trim();
        const password = document.getElementById('password').value;
        const role = document.getElementById('role').value;
        const adminCode = document.getElementById('adminCode').value;

        if (password.length < 6) {
            alert('Password must be at least 6 characters long.');
            return;
        }

        submitBtn.disabled = true;
        const originalText = submitBtn.textContent;
        submitBtn.textContent = 'Registering...';

        try {
            const res = await fetch(getApiUrl('/api/auth/register'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, email, password, role, adminCode })
            });

            const data = await res.json();

            if (res.ok) {
                alert('Registration successful! Please login.');
                window.location.href = '/login.html';
            } else {
                alert(data.message || 'Registration failed');
                submitBtn.disabled = false;
                submitBtn.textContent = originalText;
            }
        } catch (err) {
            console.error(err);
            alert('An error occurred while connecting to the server');
            submitBtn.disabled = false;
            submitBtn.textContent = originalText;
        }
    });
}
