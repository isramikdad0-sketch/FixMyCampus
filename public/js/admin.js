document.addEventListener('DOMContentLoaded', async () => {
    const tableBody = document.getElementById('adminComplaintsList');
    const token = localStorage.getItem('token');

    const getStatusClass = (status) => {
        if (status === 'Pending') return 'status-pending';
        if (status === 'In Progress') return 'status-inprogress';
        if (status === 'Resolved') return 'status-resolved';
        if (status === 'Spam') return 'status-spam';
        if (status === 'Deleted') return 'status-deleted';
        return '';
    };

    const loadComplaints = async () => {
        try {
            const res = await fetch(getApiUrl('/api/complaints'), {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (res.status === 401) {
                clearSessionAndRedirect('/login.html');
                return;
            }
            if (res.status === 403) {
                window.location.href = '/dashboard.html';
                return;
            }

            if (res.ok) {
                const complaints = await res.json();
                renderTable(complaints);
            } else {
                tableBody.innerHTML = '<tr><td colspan="10" style="text-align: center; padding: 1.5rem;">Failed to load complaints.</td></tr>';
            }
        } catch (err) {
            console.error(err);
            tableBody.innerHTML = '<tr><td colspan="10" style="text-align: center; padding: 1.5rem;">Network error while loading complaints.</td></tr>';
        }
    };

    const renderTable = (complaints) => {
        tableBody.innerHTML = '';
        if (complaints.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="10" style="text-align: center; padding: 1.5rem; color: var(--text-light);">No complaints found.</td></tr>';
            return;
        }

        complaints.forEach(c => {
            const tr = document.createElement('tr');

            let assignedInfo = '-';
            if (c.assigned_to) {
                assignedInfo = `${escapeHtml(c.assigned_to)}<br><small style="color: var(--text-light);">${escapeHtml(c.assigned_contact || '')}</small>`;
            }

            const imageCell = c.image_url
                ? `<a href="${escapeHtml(c.image_url)}" target="_blank" rel="noopener noreferrer" style="color: var(--primary); text-decoration: underline;">View</a>`
                : 'No Image';

            tr.innerHTML = `
                <td>#${c.id}</td>
                <td>${escapeHtml(c.username || 'User ' + c.user_id)}</td>
                <td>${escapeHtml(c.title)}</td>
                <td>${escapeHtml(c.category)}</td>
                <td>${escapeHtml(c.location)}</td>
                <td>${imageCell}</td>
                <td>${assignedInfo}</td>
                <td>
                    <span class="status-badge ${getStatusClass(c.status)}">${escapeHtml(c.status)}</span>
                </td>
                <td>
                    <select class="action-select" aria-label="Change status for complaint ${c.id}">
                        <option value="Pending">Pending</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Resolved">Resolved</option>
                        <option value="Spam">Spam</option>
                        <option value="Deleted">Deleted</option>
                    </select>
                </td>
                <td>
                    <button type="button" class="btn btn-sm mark-spam-btn" style="background: #f59e0b; color: white; margin-bottom: 4px;">Mark Spam</button>
                    <button type="button" class="btn btn-danger btn-sm delete-complaint-btn">Delete</button>
                </td>
            `;

            const selectEl = tr.querySelector('.action-select');
            selectEl.value = c.status;
            selectEl.addEventListener('change', async () => {
                const updated = await updateStatus(c.id, selectEl.value, c.assigned_to || '', c.assigned_contact || '');
                if (!updated) {
                    selectEl.value = c.status;
                }
            });

            tr.querySelector('.mark-spam-btn').addEventListener('click', () => {
                updateStatus(c.id, 'Spam', '', '');
            });

            tr.querySelector('.delete-complaint-btn').addEventListener('click', () => {
                deleteComplaint(c.id);
            });

            tableBody.appendChild(tr);
        });
    };

    const updateStatus = async (id, status, existingAssignedTo, existingContact) => {
        let assigned_to = existingAssignedTo;
        let assigned_contact = existingContact;

        if (status === 'In Progress') {
            if (!assigned_to || assigned_to === 'null' || assigned_to === 'undefined') {
                assigned_to = prompt('Enter name of person handling this:');
                if (!assigned_to || !assigned_to.trim()) return false;

                assigned_contact = prompt('Enter contact number:');
                if (!assigned_contact || !assigned_contact.trim()) return false;
            }
        }

        if (status === 'Resolved') {
            if ((!assigned_to || assigned_to === 'null') && !confirm('No staff assigned yet. Resolve anyway?')) {
                return false;
            }
        }

        try {
            const body = { status };
            if (assigned_to && assigned_to !== 'null') body.assigned_to = assigned_to.trim();
            if (assigned_contact && assigned_contact !== 'null') body.assigned_contact = assigned_contact.trim();

            const res = await fetch(getApiUrl(`/api/complaints/${id}/status`), {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(body)
            });

            if (res.status === 401) {
                clearSessionAndRedirect('/login.html');
                return false;
            }

            if (res.ok) {
                await loadComplaints();
                return true;
            } else {
                const data = await res.json().catch(() => ({}));
                alert(data.message || 'Failed to update status');
                return false;
            }
        } catch (err) {
            console.error(err);
            alert('Network error while updating status');
            return false;
        }
    };

    const deleteComplaint = async (id) => {
        if (!confirm('Are you sure you want to delete this complaint?')) return;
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
                await loadComplaints();
            } else {
                const data = await res.json().catch(() => ({}));
                alert(data.message || 'Failed to delete');
            }
        } catch (err) {
            console.error(err);
            alert('Network error while deleting complaint');
        }
    };

    await loadComplaints();
});
