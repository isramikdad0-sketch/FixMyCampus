document.addEventListener('DOMContentLoaded', async () => {
    const grid = document.getElementById('complaintsGrid');
    const filters = document.querySelectorAll('.filters button');
    let allComplaints = [];

    const NO_IMAGE_SVG = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200" viewBox="0 0 400 200">' +
        '<rect width="400" height="200" fill="#e5e7eb"/>' +
        '<text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#6b7280" font-family="sans-serif" font-size="16">No Image Attached</text>' +
        '</svg>'
    );

    const getStatusBadgeClass = (status) => {
        if (status === 'Pending') return 'status-pending';
        if (status === 'In Progress') return 'status-inprogress';
        if (status === 'Resolved') return 'status-resolved';
        if (status === 'Spam') return 'status-spam';
        if (status === 'Deleted') return 'status-deleted';
        return '';
    };

    const getStatusColor = (status) => {
        if (status === 'Pending') return '#d97706';
        if (status === 'In Progress') return '#2563eb';
        if (status === 'Resolved') return '#059669';
        if (status === 'Spam') return '#dc2626';
        return '#4b5563';
    };

    const loadComplaints = async () => {
        const token = localStorage.getItem('token');
        try {
            const res = await fetch(getApiUrl('/api/complaints'), {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (res.status === 401) {
                clearSessionAndRedirect('/login.html');
                return;
            }

            if (res.ok) {
                allComplaints = await res.json();
                renderComplaints(allComplaints);
                renderHistoryTable(allComplaints);
            } else {
                console.error('Failed to load complaints');
                grid.innerHTML = '<p class="empty-state">Failed to load complaints.</p>';
            }
        } catch (err) {
            console.error(err);
            grid.innerHTML = '<p class="empty-state">Network error while loading complaints.</p>';
        }
    };

    const renderComplaints = (complaints) => {
        grid.innerHTML = '';
        if (complaints.length === 0) {
            grid.innerHTML = '<p class="empty-state">No complaints found.</p>';
            return;
        }

        complaints.forEach(c => {
            const card = document.createElement('div');
            card.className = 'complaint-card';

            const statusClass = getStatusBadgeClass(c.status);
            const imageUrl = c.image_url ? escapeHtml(c.image_url) : NO_IMAGE_SVG;

            card.innerHTML = `
                <div class="card-image">
                    <img src="${imageUrl}" alt="Complaint Image">
                </div>
                <div class="card-content">
                    <div class="card-header">
                        <span class="status-badge ${statusClass}">${escapeHtml(c.status)}</span>
                        <small>${new Date(c.created_at).toLocaleDateString()}</small>
                    </div>
                    <h3 class="card-title">${escapeHtml(c.title)}</h3>
                    <div class="card-meta">
                        <span>📍 ${escapeHtml(c.location)}</span>
                        <span>🏷️ ${escapeHtml(c.category)}</span>
                    </div>
                    <p class="card-desc">${escapeHtml(c.description)}</p>
                    
                    ${c.assigned_to ? `<p style="margin-top: 0.5rem; font-size: 0.9rem; color: var(--primary);"><strong>Assigned To:</strong> ${escapeHtml(c.assigned_to)}</p>` : ''}
                    ${c.assigned_contact ? `<p style="margin-top: 0.25rem; font-size: 0.9rem; color: var(--text-light);"><strong>Contact:</strong> ${escapeHtml(c.assigned_contact)}</p>` : ''}
                    ${c.resolved_at ? `<p style="margin-top: 0.25rem; font-size: 0.9rem; color: var(--success);"><strong>Resolved At:</strong> ${new Date(c.resolved_at).toLocaleString()}</p>` : ''}

                    ${c.status === 'Pending' ? `
                        <button type="button" class="btn btn-danger cancel-complaint-btn" data-id="${c.id}" style="width: 100%; margin-top: auto; padding: 0.5rem;">Cancel Complaint</button>
                    ` : ''}
                </div>
            `;

            const img = card.querySelector('.card-image img');
            if (img) {
                img.addEventListener('error', () => {
                    if (img.src !== NO_IMAGE_SVG) {
                        img.src = NO_IMAGE_SVG;
                    }
                });
            }

            const cancelBtn = card.querySelector('.cancel-complaint-btn');
            if (cancelBtn) {
                cancelBtn.addEventListener('click', () => window.deleteComplaint(c.id));
            }

            grid.appendChild(card);
        });
    };

    const renderHistoryTable = (complaints) => {
        const tableBody = document.getElementById('historyTableBody');
        if (!tableBody) return;

        tableBody.innerHTML = '';
        if (complaints.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="4" style="padding: 1rem; text-align: center; color: var(--text-light);">No complaint history yet.</td></tr>';
            return;
        }

        complaints.forEach(c => {
            const tr = document.createElement('tr');
            tr.style.borderBottom = '1px solid var(--border-color)';

            const statusColor = getStatusColor(c.status);

            tr.innerHTML = `
                <td style="padding: 1rem;">${new Date(c.created_at).toLocaleDateString()}</td>
                <td style="padding: 1rem; font-weight: 500;">${escapeHtml(c.title)}</td>
                <td style="padding: 1rem;">${escapeHtml(c.category)}</td>
                <td style="padding: 1rem; color: ${statusColor}; font-weight: 600;">${escapeHtml(c.status)}</td>
            `;
            tableBody.appendChild(tr);
        });
    };

    // Filter Logic
    filters.forEach(btn => {
        btn.addEventListener('click', () => {
            filters.forEach(b => {
                b.classList.remove('active');
                b.style.backgroundColor = 'transparent';
                b.style.color = 'var(--primary)';
            });

            btn.classList.add('active');
            btn.style.backgroundColor = 'var(--primary)';
            btn.style.color = 'white';

            const filter = btn.getAttribute('data-filter');
            if (filter === 'all') {
                renderComplaints(allComplaints);
            } else {
                const filtered = allComplaints.filter(c => c.status === filter);
                renderComplaints(filtered);
            }
        });
    });

    await loadComplaints();

    window.deleteComplaint = async (id) => {
        if (!confirm('Are you sure you want to cancel this complaint?')) return;
        const token = localStorage.getItem('token');
        try {
            const res = await fetch(getApiUrl(`/api/complaints/${id}`), {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (res.status === 401) {
                clearSessionAndRedirect('/login.html');
                return;
            }

            if (res.ok) {
                alert('Complaint cancelled');
                await loadComplaints();
            } else {
                const data = await res.json();
                alert(data.message || 'Failed to cancel');
            }
        } catch (err) {
            console.error(err);
            alert('Network error while cancelling complaint');
        }
    };
});
