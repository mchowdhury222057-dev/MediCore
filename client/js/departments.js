const user = initLayout({ activeKey: 'departments', pageTitle: 'Departments' });
const canWrite = user && user.role === 'SUPER_ADMIN';

if (user) {
  if (canWrite) {
    document.getElementById('add-dept-btn').hidden = false;
    document.getElementById('add-dept-btn').addEventListener('click', () => openDeptModal());
  }
  loadDepartments();
}

async function loadDepartments() {
  const tbody = document.getElementById('dept-tbody');
  try {
    const res = await Api.get('/departments');
    if (res.data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><div class="icon">${icon('department', { size: 26 })}</div>No departments found.</div></td></tr>`;
      return;
    }
    tbody.innerHTML = res.data.map((d) => `
      <tr>
        <td class="cell-primary">${escapeHtml(d.name)}</td>
        <td>${d.location || '-'}</td>
        <td>${d._count.doctors}</td>
        <td>${d._count.nurses}</td>
        <td>${statusBadge(d.status)}</td>
        <td>
          <div class="row-actions">
            ${canWrite ? `<button class="btn btn-sm btn-secondary" data-edit='${JSON.stringify(d).replace(/'/g, '&#39;')}'>Edit</button>` : ''}
            ${canWrite ? `<button class="btn btn-sm btn-outline-danger" data-delete="${d.id}">Delete</button>` : ''}
          </div>
        </td>
      </tr>
    `).join('');
    tbody.querySelectorAll('[data-edit]').forEach((btn) => btn.addEventListener('click', () => openDeptModal(JSON.parse(btn.dataset.edit))));
    tbody.querySelectorAll('[data-delete]').forEach((btn) => btn.addEventListener('click', () => deleteDept(btn.dataset.delete)));
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state">Unable to load departments.</div></td></tr>`;
    showApiError(err, 'Unable to load departments.');
  }
}

async function deleteDept(id) {
  const confirmed = await confirmDialog({ message: 'Are you sure you want to delete this department? This action cannot be undone.' });
  if (!confirmed) return;
  try {
    await Api.delete(`/departments/${id}`);
    showToast('Department deleted successfully.', 'success');
    loadDepartments();
  } catch (err) {
    showApiError(err, 'Unable to delete department.');
  }
}

function openDeptModal(dept) {
  const isEdit = Boolean(dept);
  const overlay = openModal({
    title: isEdit ? 'Edit Department' : 'Add Department',
    bodyHtml: `
      <form id="dept-form" novalidate>
        <div class="form-group"><label>Name <span class="required">*</span></label><input type="text" name="name" value="${escapeHtml(dept?.name || '')}" required /></div>
        <div class="form-group"><label>Location</label><input type="text" name="location" value="${escapeHtml(dept?.location || '')}" /></div>
        <div class="form-group"><label>Description</label><textarea name="description">${escapeHtml(dept?.description || '')}</textarea></div>
        ${isEdit ? `<div class="form-group"><label>Status</label><select name="status"><option value="ACTIVE" ${dept.status === 'ACTIVE' ? 'selected' : ''}>Active</option><option value="INACTIVE" ${dept.status === 'INACTIVE' ? 'selected' : ''}>Inactive</option></select></div>` : ''}
      </form>
    `,
    footerHtml: `<button class="btn btn-secondary" id="cancel-btn">Cancel</button><button class="btn btn-primary" id="save-btn">${isEdit ? 'Save Changes' : 'Add Department'}</button>`,
  });
  overlay.querySelector('#cancel-btn').addEventListener('click', closeModal);
  overlay.querySelector('#save-btn').addEventListener('click', async () => {
    const form = document.getElementById('dept-form');
    if (!form.reportValidity()) return;
    const payload = Object.fromEntries(new FormData(form).entries());
    const saveBtn = overlay.querySelector('#save-btn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
    try {
      if (isEdit) await Api.put(`/departments/${dept.id}`, payload);
      else await Api.post('/departments', payload);
      showToast(isEdit ? 'Department updated successfully.' : 'Department created successfully.', 'success');
      closeModal();
      loadDepartments();
    } catch (err) {
      showApiError(err, 'Unable to save department.');
      saveBtn.disabled = false;
      saveBtn.textContent = isEdit ? 'Save Changes' : 'Add Department';
    }
  });
}
