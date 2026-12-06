document.getElementById('complaintForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const form = e.target;
    const submitBtn = form.querySelector('button[type="submit"]');
    const title = document.getElementById('title').value.trim();
    const category = document.getElementById('category').value;
    const location = document.getElementById('location').value.trim();
    const description = document.getElementById('description').value.trim();
    const imageFile = document.getElementById('image').files[0];

    if (!title || !category || !location || !description) {
        alert('Please fill out all required fields.');
        return;
    }

    const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    const MAX_BYTES = 3 * 1024 * 1024;
    if (imageFile) {
        if (!ALLOWED_TYPES.includes(imageFile.type)) {
            alert('Please upload a JPEG, PNG, GIF, or WebP image.');
            return;
        }
        if (imageFile.size > MAX_BYTES) {
            alert('Image size must be 3 MB or less.');
            return;
        }
    }

    const formData = new FormData();
    formData.append('title', title);
    formData.append('category', category);
    formData.append('location', location);
    formData.append('description', description);
    if (imageFile) {
        formData.append('image', imageFile);
    }

    const token = localStorage.getItem('token');
    submitBtn.disabled = true;
    const originalText = submitBtn.textContent;
    submitBtn.textContent = 'Submitting...';

    try {
        const res = await fetch(getApiUrl('/api/complaints'), {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`
            },
            body: formData
        });

        if (res.status === 401) {
            clearSessionAndRedirect('/login.html');
            return;
        }

        const contentType = res.headers.get('content-type');
        let data;
        if (contentType && contentType.includes('application/json')) {
            data = await res.json();
        } else {
            data = { message: await res.text() };
        }

        if (res.ok) {
            alert('Complaint submitted successfully!');
            window.location.href = '/dashboard.html';
        } else {
            alert(data.message || 'Submission failed');
            submitBtn.disabled = false;
            submitBtn.textContent = originalText;
        }
    } catch (err) {
        console.error('Report error:', err);
        alert('An error occurred while submitting your complaint.');
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
    }
});
