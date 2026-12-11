const user = initLayout({ activeKey: 'users', pageTitle: 'Users' });
const state = { page: 1, search: '', role: '' };
const ROLES = ['SUPER_ADMIN', 'ADMIN', 'DOCTOR', 'NURSE', 'PHARMACIST', 'LAB_TECHNICIAN', 'ACCOUNTANT'];

if (user) {
  document.getElementById('add-user-btn').addEventListener('click', () => openUserModal());
  document.getElementById('search-input').addEventListener('input', debounce((e) => { state.search = e.target.value.trim(); state.page = 1; load(); }));
  document.getElementById('role-filter').addEventListener('change', (e) => { state.role = e.target.value; state.page = 1; load(); });
  load();
}

async function load() {
  const tbody = document.getElementById('users-tbody');
  tbody.innerHTML = `<tr><td colspan="6"><div class="loading-row"><div class="spinner"></div> Loading users...</div></td></tr>`;
  try {
    const res = await Api.get('/users', { search: state.search, role: state.role, page: state.page, limit: 10 });
    if (res.data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><div class="icon">${icon('users', { size: 26 })}</div>No users found.</div></td></tr>`;
    } else {
      tbody.innerHTML = res.data.map((u) => `
        <tr>
          <td class="cell-primary">${escapeHtml(u.name)}</td>
          <td>${escapeHtml(u.email)}</td>
          <td><span class="badge badge-neutral">${u.role.replace('_', ' ')}</span></td>
          <td>${statusBadge(u.status)}</td>
          <td class="cell-muted">${formatDate(u.createdAt)}</td>
          <td>
            <div class="row-actions">
              <button class="btn btn-sm btn-secondary" data-edit="${u.id}">Edit</button>
              ${u.id !== user.id ? `<button class="btn btn-sm btn-outline-danger" data-delete="${u.id}">Delete</button>` : ''}
            </div>
          </td>
        </tr>
      `).join('');
      tbody.querySelectorAll('[data-edit]').forEach((btn) => btn.addEventListener('click', () => editUser(btn.dataset.edit)));
      tbody.querySelectorAll('[data-delete]').forEach((btn) => btn.addEventListener('click', () => deleteUser(btn.dataset.delete)));
    }
    renderPagination(document.getElementById('pagination-container'), res.meta, (page) => { state.page = page; load(); });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state">Unable to load users.</div></td></tr>`;
    showApiError(err, 'Unable to load users.');
  }
}

async function editUser(id) {
  try {
    const res = await Api.get(`/users/${id}`);
    openUserModal(res.data);
  } catch (err) {
    showApiError(err, 'Unable to load user.');
  }
}

async function deleteUser(id) {
  const confirmed = await confirmDialog({ message: 'Are you sure you want to delete this user account? This action cannot be undone.' });
  if (!confirmed) return;
  try {
    await Api.delete(`/users/${id}`);
    showToast('User deleted successfully.', 'success');
    load();
  } catch (err) {
    showApiError(err, 'Unable to delete user.');
  }
}

function openUserModal(editUserData) {
  const isEdit = Boolean(editUserData);
  const roleOptions = ROLES.map((r) => `<option value="${r}" ${editUserData?.role === r ? 'selected' : ''}>${r.replace('_', ' ')}</option>`).join('');

  const overlay = openModal({
    title: isEdit ? 'Edit User' : 'Add New User',
    bodyHtml: `
      <form id="user-form" novalidate>
        <div class="form-group"><label>Full Name <span class="required">*</span></label><input type="text" name="name" value="${escapeHtml(editUserData?.name || '')}" required /></div>
        <div class="form-group"><label>Email <span class="required">*</span></label><input type="email" name="email" value="${escapeHtml(editUserData?.email || '')}" required /></div>
        <div class="form-group"><label>Password ${isEdit ? '(leave blank to keep unchanged)' : '<span class="required">*</span>'}</label><input type="password" name="password" minlength="6" ${!isEdit ? 'required' : ''} /></div>
        <div class="form-row">
          <div class="form-group"><label>Role <span class="required">*</span></label><select name="role" required><option value="">Select role</option>${roleOptions}</select></div>
          <div class="form-group"><label>Phone</label><input type="text" name="phone" value="${escapeHtml(editUserData?.phone || '')}" /></div>
        </div>
        ${isEdit ? `<div class="form-group"><label>Status</label><select name="status"><option value="ACTIVE" ${editUserData.status === 'ACTIVE' ? 'selected' : ''}>Active</option><option value="INACTIVE" ${editUserData.status === 'INACTIVE' ? 'selected' : ''}>Inactive</option><option value="SUSPENDED" ${editUserData.status === 'SUSPENDED' ? 'selected' : ''}>Suspended</option></select></div>` : ''}
      </form>
    `,
    footerHtml: `<button class="btn btn-secondary" id="cancel-btn">Cancel</button><button class="btn btn-primary" id="save-btn">${isEdit ? 'Save Changes' : 'Add User'}</button>`,
  });

  overlay.querySelector('#cancel-btn').addEventListener('click', closeModal);
  overlay.querySelector('#save-btn').addEventListener('click', async () => {
    const form = document.getElementById('user-form');
    if (!form.reportValidity()) return;
    const payload = Object.fromEntries(new FormData(form).entries());
    if (!payload.password) delete payload.password;
    const saveBtn = overlay.querySelector('#save-btn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
    try {
      if (isEdit) await Api.put(`/users/${editUserData.id}`, payload);
      else await Api.post('/users', payload);
      showToast(isEdit ? 'User updated successfully.' : 'User created successfully.', 'success');
      closeModal();
      load();
    } catch (err) {
      showApiError(err, 'Unable to save user.');
      saveBtn.disabled = false;
      saveBtn.textContent = isEdit ? 'Save Changes' : 'Add User';
    }
  });
}
