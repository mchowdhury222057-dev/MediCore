const user = initLayout({ activeKey: 'doctors', pageTitle: 'Doctors' });

const state = { page: 1, search: '', departmentId: '' };
const canWrite = user && user.role === 'SUPER_ADMIN';
let departments = [];

if (user) {
  if (canWrite) {
    document.getElementById('add-doctor-btn').hidden = false;
    document.getElementById('add-doctor-btn').addEventListener('click', () => openDoctorModal());
  }

  document.getElementById('search-input').addEventListener('input', debounce((e) => {
    state.search = e.target.value.trim();
    state.page = 1;
    loadDoctors();
  }));
  document.getElementById('department-filter').addEventListener('change', (e) => {
    state.departmentId = e.target.value;
    state.page = 1;
    loadDoctors();
  });

  loadDepartments();
  loadDoctors();
}

async function loadDepartments() {
  try {
    const res = await Api.get('/departments');
    departments = res.data;
    const filter = document.getElementById('department-filter');
    departments.forEach((d) => {
      const opt = document.createElement('option');
      opt.value = d.id;
      opt.textContent = d.name;
      filter.appendChild(opt);
    });
  } catch (err) {
    // non-critical
  }
}

async function loadDoctors() {
  const tbody = document.getElementById('doctors-tbody');
  tbody.innerHTML = `<tr><td colspan="7"><div class="loading-row"><div class="spinner"></div> Loading doctors...</div></td></tr>`;
  try {
    const res = await Api.get('/doctors', { search: state.search, departmentId: state.departmentId, page: state.page, limit: 10 });
    renderTable(res.data);
    renderPagination(document.getElementById('pagination-container'), res.meta, (page) => {
      state.page = page;
      loadDoctors();
    });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state">Unable to load doctors.</div></td></tr>`;
    showApiError(err, 'Unable to load doctors.');
  }
}

function renderTable(doctors) {
  const tbody = document.getElementById('doctors-tbody');
  if (doctors.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><div class="icon">${icon('doctor', { size: 26 })}</div>No doctors found.</div></td></tr>`;
    return;
  }
  tbody.innerHTML = doctors.map((d) => `
    <tr>
      <td class="cell-primary">${d.doctorCode}</td>
      <td>Dr. ${escapeHtml(d.firstName)} ${escapeHtml(d.lastName)}</td>
      <td>${escapeHtml(d.specialization)}</td>
      <td>${d.department ? escapeHtml(d.department.name) : '-'}</td>
      <td>${d.phone || '-'}</td>
      <td>${statusBadge(d.status)}</td>
      <td>
        <div class="row-actions">
          <button class="btn btn-sm btn-secondary" onclick="location.href='doctor-details.html?id=${d.id}'">View</button>
          ${canWrite ? `<button class="btn btn-sm btn-secondary" data-edit="${d.id}">Edit</button>` : ''}
          ${canWrite ? `<button class="btn btn-sm btn-outline-danger" data-delete="${d.id}">Delete</button>` : ''}
        </div>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('[data-edit]').forEach((btn) => btn.addEventListener('click', () => editDoctor(btn.dataset.edit)));
  tbody.querySelectorAll('[data-delete]').forEach((btn) => btn.addEventListener('click', () => deleteDoctor(btn.dataset.delete)));
}

async function editDoctor(id) {
  try {
    const res = await Api.get(`/doctors/${id}`);
    openDoctorModal(res.data);
  } catch (err) {
    showApiError(err, 'Unable to load doctor.');
  }
}

async function deleteDoctor(id) {
  const confirmed = await confirmDialog({ message: 'Are you sure you want to remove this doctor? This action cannot be undone.' });
  if (!confirmed) return;
  try {
    await Api.delete(`/doctors/${id}`);
    showToast('Doctor removed successfully.', 'success');
    loadDoctors();
  } catch (err) {
    showApiError(err, 'Unable to remove doctor.');
  }
}

function openDoctorModal(doctor) {
  const isEdit = Boolean(doctor);
  const deptOptions = departments.map((d) => `<option value="${d.id}" ${doctor?.departmentId === d.id ? 'selected' : ''}>${escapeHtml(d.name)}</option>`).join('');

  const overlay = openModal({
    title: isEdit ? 'Edit Doctor' : 'Add New Doctor',
    size: 'modal-lg',
    bodyHtml: `
      <form id="doctor-form" novalidate>
        <div class="form-row">
          <div class="form-group"><label>First Name <span class="required">*</span></label><input type="text" name="firstName" value="${escapeHtml(doctor?.firstName || '')}" required /></div>
          <div class="form-group"><label>Last Name <span class="required">*</span></label><input type="text" name="lastName" value="${escapeHtml(doctor?.lastName || '')}" required /></div>
        </div>
        ${!isEdit ? `
        <div class="form-row">
          <div class="form-group"><label>Email <span class="required">*</span></label><input type="email" name="email" required /></div>
          <div class="form-group"><label>Password <span class="required">*</span></label><input type="password" name="password" minlength="6" required /></div>
        </div>` : ''}
        <div class="form-row">
          <div class="form-group"><label>Specialization <span class="required">*</span></label><input type="text" name="specialization" value="${escapeHtml(doctor?.specialization || '')}" required /></div>
          <div class="form-group"><label>Department</label><select name="departmentId"><option value="">None</option>${deptOptions}</select></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Phone</label><input type="text" name="phone" value="${escapeHtml(doctor?.phone || '')}" /></div>
          <div class="form-group"><label>License Number ${!isEdit ? '<span class="required">*</span>' : ''}</label><input type="text" name="licenseNumber" value="${escapeHtml(doctor?.licenseNumber || '')}" ${!isEdit ? 'required' : 'readonly'} /></div>
        </div>
        ${isEdit ? `
        <div class="form-group"><label>Status</label>
          <select name="status">
            <option value="ACTIVE" ${doctor.status === 'ACTIVE' ? 'selected' : ''}>Active</option>
            <option value="INACTIVE" ${doctor.status === 'INACTIVE' ? 'selected' : ''}>Inactive</option>
          </select>
        </div>` : ''}
      </form>
    `,
    footerHtml: `
      <button class="btn btn-secondary" id="cancel-btn">Cancel</button>
      <button class="btn btn-primary" id="save-btn">${isEdit ? 'Save Changes' : 'Add Doctor'}</button>
    `,
  });

  overlay.querySelector('#cancel-btn').addEventListener('click', closeModal);
  overlay.querySelector('#save-btn').addEventListener('click', async () => {
    const form = document.getElementById('doctor-form');
    if (!form.reportValidity()) return;
    const payload = Object.fromEntries(new FormData(form).entries());
    Object.keys(payload).forEach((k) => { if (payload[k] === '') delete payload[k]; });

    const saveBtn = overlay.querySelector('#save-btn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
    try {
      if (isEdit) {
        await Api.put(`/doctors/${doctor.id}`, payload);
        showToast('Doctor updated successfully.', 'success');
      } else {
        await Api.post('/doctors', payload);
        showToast('Doctor added successfully.', 'success');
      }
      closeModal();
      loadDoctors();
    } catch (err) {
      showApiError(err, 'Unable to save doctor.');
      saveBtn.disabled = false;
      saveBtn.textContent = isEdit ? 'Save Changes' : 'Add Doctor';
    }
  });
}
