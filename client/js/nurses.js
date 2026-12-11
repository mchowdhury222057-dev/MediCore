const user = initLayout({ activeKey: 'nurses', pageTitle: 'Nurses' });
const state = { page: 1, search: '' };
const canWrite = user && user.role === 'SUPER_ADMIN';
let departments = [];
let wards = [];

if (user) {
  if (canWrite) {
    document.getElementById('add-nurse-btn').hidden = false;
    document.getElementById('add-nurse-btn').addEventListener('click', () => openNurseModal());
  }
  document.getElementById('search-input').addEventListener('input', debounce((e) => {
    state.search = e.target.value.trim();
    state.page = 1;
    loadNurses();
  }));
  Promise.all([Api.get('/departments'), Api.get('/wards')]).then(([d, w]) => {
    departments = d.data;
    wards = w.data;
  }).catch(() => {});
  loadNurses();
}

async function loadNurses() {
  const tbody = document.getElementById('nurses-tbody');
  tbody.innerHTML = `<tr><td colspan="7"><div class="loading-row"><div class="spinner"></div> Loading nurses...</div></td></tr>`;
  try {
    const res = await Api.get('/nurses', { search: state.search, page: state.page, limit: 10 });
    if (res.data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><div class="icon">${icon('nurse', { size: 26 })}</div>No nurses found.</div></td></tr>`;
    } else {
      tbody.innerHTML = res.data.map((n) => `
        <tr>
          <td class="cell-primary">${n.nurseCode}</td>
          <td>${escapeHtml(n.firstName)} ${escapeHtml(n.lastName)}</td>
          <td>${n.department ? escapeHtml(n.department.name) : '-'}</td>
          <td>${n.ward ? escapeHtml(n.ward.name) : '-'}</td>
          <td>${n.phone || '-'}</td>
          <td>${statusBadge(n.status)}</td>
          <td>
            <div class="row-actions">
              ${canWrite ? `<button class="btn btn-sm btn-secondary" data-edit="${n.id}">Edit</button>` : ''}
              ${canWrite ? `<button class="btn btn-sm btn-outline-danger" data-delete="${n.id}">Delete</button>` : ''}
            </div>
          </td>
        </tr>
      `).join('');
      tbody.querySelectorAll('[data-edit]').forEach((btn) => btn.addEventListener('click', () => editNurse(btn.dataset.edit)));
      tbody.querySelectorAll('[data-delete]').forEach((btn) => btn.addEventListener('click', () => deleteNurse(btn.dataset.delete)));
    }
    renderPagination(document.getElementById('pagination-container'), res.meta, (page) => { state.page = page; loadNurses(); });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state">Unable to load nurses.</div></td></tr>`;
    showApiError(err, 'Unable to load nurses.');
  }
}

async function editNurse(id) {
  try {
    const res = await Api.get(`/nurses/${id}`);
    openNurseModal(res.data);
  } catch (err) {
    showApiError(err, 'Unable to load nurse.');
  }
}

async function deleteNurse(id) {
  const confirmed = await confirmDialog({ message: 'Are you sure you want to remove this nurse? This action cannot be undone.' });
  if (!confirmed) return;
  try {
    await Api.delete(`/nurses/${id}`);
    showToast('Nurse removed successfully.', 'success');
    loadNurses();
  } catch (err) {
    showApiError(err, 'Unable to remove nurse.');
  }
}

function openNurseModal(nurse) {
  const isEdit = Boolean(nurse);
  const deptOptions = departments.map((d) => `<option value="${d.id}" ${nurse?.departmentId === d.id ? 'selected' : ''}>${escapeHtml(d.name)}</option>`).join('');
  const wardOptions = wards.map((w) => `<option value="${w.id}" ${nurse?.wardId === w.id ? 'selected' : ''}>${escapeHtml(w.name)}</option>`).join('');

  const overlay = openModal({
    title: isEdit ? 'Edit Nurse' : 'Add New Nurse',
    size: 'modal-lg',
    bodyHtml: `
      <form id="nurse-form" novalidate>
        <div class="form-row">
          <div class="form-group"><label>First Name <span class="required">*</span></label><input type="text" name="firstName" value="${escapeHtml(nurse?.firstName || '')}" required /></div>
          <div class="form-group"><label>Last Name <span class="required">*</span></label><input type="text" name="lastName" value="${escapeHtml(nurse?.lastName || '')}" required /></div>
        </div>
        ${!isEdit ? `
        <div class="form-row">
          <div class="form-group"><label>Email <span class="required">*</span></label><input type="email" name="email" required /></div>
          <div class="form-group"><label>Password <span class="required">*</span></label><input type="password" name="password" minlength="6" required /></div>
        </div>` : ''}
        <div class="form-row">
          <div class="form-group"><label>Department</label><select name="departmentId"><option value="">None</option>${deptOptions}</select></div>
          <div class="form-group"><label>Ward</label><select name="wardId"><option value="">Unassigned</option>${wardOptions}</select></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Phone</label><input type="text" name="phone" value="${escapeHtml(nurse?.phone || '')}" /></div>
          ${isEdit ? `<div class="form-group"><label>Status</label><select name="status"><option value="ACTIVE" ${nurse.status === 'ACTIVE' ? 'selected' : ''}>Active</option><option value="INACTIVE" ${nurse.status === 'INACTIVE' ? 'selected' : ''}>Inactive</option></select></div>` : '<div></div>'}
        </div>
      </form>
    `,
    footerHtml: `<button class="btn btn-secondary" id="cancel-btn">Cancel</button><button class="btn btn-primary" id="save-btn">${isEdit ? 'Save Changes' : 'Add Nurse'}</button>`,
  });

  overlay.querySelector('#cancel-btn').addEventListener('click', closeModal);
  overlay.querySelector('#save-btn').addEventListener('click', async () => {
    const form = document.getElementById('nurse-form');
    if (!form.reportValidity()) return;
    const payload = Object.fromEntries(new FormData(form).entries());
    Object.keys(payload).forEach((k) => { if (payload[k] === '') delete payload[k]; });
    const saveBtn = overlay.querySelector('#save-btn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
    try {
      if (isEdit) await Api.put(`/nurses/${nurse.id}`, payload);
      else await Api.post('/nurses', payload);
      showToast(isEdit ? 'Nurse updated successfully.' : 'Nurse added successfully.', 'success');
      closeModal();
      loadNurses();
    } catch (err) {
      showApiError(err, 'Unable to save nurse.');
      saveBtn.disabled = false;
      saveBtn.textContent = isEdit ? 'Save Changes' : 'Add Nurse';
    }
  });
}
