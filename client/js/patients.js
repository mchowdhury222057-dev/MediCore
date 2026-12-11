const user = initLayout({ activeKey: 'patients', pageTitle: 'Patients' });

const state = { page: 1, search: '', gender: '' };
const canWrite = user && (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN');

if (user) {
  const urlParams = new URLSearchParams(location.search);
  if (urlParams.get('search')) {
    state.search = urlParams.get('search');
    document.getElementById('search-input').value = state.search;
  }

  if (canWrite) {
    document.getElementById('add-patient-btn').hidden = false;
    document.getElementById('add-patient-btn').addEventListener('click', () => openPatientModal());
  }

  document.getElementById('search-input').addEventListener('input', debounce((e) => {
    state.search = e.target.value.trim();
    state.page = 1;
    loadPatients();
  }));

  document.getElementById('gender-filter').addEventListener('change', (e) => {
    state.gender = e.target.value;
    state.page = 1;
    loadPatients();
  });

  loadPatients();
}

async function loadPatients() {
  const tbody = document.getElementById('patients-tbody');
  tbody.innerHTML = `<tr><td colspan="8"><div class="loading-row"><div class="spinner"></div> Loading patients...</div></td></tr>`;
  try {
    const res = await Api.get('/patients', { search: state.search, gender: state.gender, page: state.page, limit: 10 });
    renderTable(res.data);
    renderPagination(document.getElementById('pagination-container'), res.meta, (page) => {
      state.page = page;
      loadPatients();
    });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state">Unable to load patients.</div></td></tr>`;
    showApiError(err, 'Unable to load patients.');
  }
}

function renderTable(patients) {
  const tbody = document.getElementById('patients-tbody');
  if (patients.length === 0) {
    const filtered = Boolean(state.search || state.gender);
    tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><div class="icon">${icon('patient', { size: 26 })}</div>
      <div>${filtered ? 'No patients match this search.' : 'No patients registered yet.'}</div>
      ${filtered ? '<button type="button" class="btn btn-secondary btn-sm" id="clear-search-btn">Clear search</button>' : ''}
    </div></td></tr>`;
    document.getElementById('clear-search-btn')?.addEventListener('click', () => {
      state.search = '';
      state.gender = '';
      state.page = 1;
      document.getElementById('search-input').value = '';
      document.getElementById('gender-filter').value = '';
      loadPatients();
    });
    return;
  }
  tbody.innerHTML = patients.map((p) => `
    <tr>
      <td class="cell-primary">${escapeHtml(p.patientCode)}</td>
      <td>${personCell(`${p.firstName} ${p.lastName}`)}</td>
      <td>${escapeHtml(sentenceCase(p.gender))}</td>
      <td class="num">${calculateAge(p.dateOfBirth)}</td>
      <td>${escapeHtml((p.bloodGroup || '-').replace('_POS', '+').replace('_NEG', '-'))}</td>
      <td class="num">${escapeHtml(p.phone || '-')}</td>
      <td class="cell-muted">${formatDate(p.createdAt)}</td>
      <td>
        <div class="row-actions">
          <a class="btn btn-sm btn-secondary" href="patient-details.html?id=${encodeURIComponent(p.id)}">${icon('eye', { size: 16 })} View</a>
          ${canWrite ? `<button class="btn btn-sm btn-secondary btn-icon" data-edit="${p.id}" title="Edit patient" aria-label="Edit ${escapeHtml(p.firstName)} ${escapeHtml(p.lastName)}">${icon('edit', { size: 16 })}</button>` : ''}
          ${canWrite ? `<button class="btn btn-sm btn-outline-danger btn-icon" data-delete="${p.id}" title="Delete patient" aria-label="Delete ${escapeHtml(p.firstName)} ${escapeHtml(p.lastName)}">${icon('trash', { size: 16 })}</button>` : ''}
        </div>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('[data-edit]').forEach((btn) => btn.addEventListener('click', () => editPatient(btn.dataset.edit)));
  tbody.querySelectorAll('[data-delete]').forEach((btn) => btn.addEventListener('click', () => deletePatient(btn.dataset.delete)));
}

async function editPatient(id) {
  try {
    const res = await Api.get(`/patients/${id}`);
    openPatientModal(res.data);
  } catch (err) {
    showApiError(err, 'Unable to load patient.');
  }
}

async function deletePatient(id) {
  const confirmed = await confirmDialog({ message: 'Are you sure you want to delete this patient? This action cannot be undone.' });
  if (!confirmed) return;
  try {
    await Api.delete(`/patients/${id}`);
    showToast('Patient deleted successfully.', 'success');
    loadPatients();
  } catch (err) {
    showApiError(err, 'Unable to delete patient.');
  }
}

function openPatientModal(patient) {
  const isEdit = Boolean(patient);
  const dob = patient?.dateOfBirth ? patient.dateOfBirth.slice(0, 10) : '';

  const overlay = openModal({
    title: isEdit ? 'Edit patient' : 'Register a new patient',
    size: 'modal-lg',
    bodyHtml: `
      <form id="patient-form" novalidate>
        <div class="form-row">
          <div class="form-group">
            <label>First Name <span class="required">*</span></label>
            <input type="text" name="firstName" value="${escapeHtml(patient?.firstName || '')}" required />
          </div>
          <div class="form-group">
            <label>Last Name <span class="required">*</span></label>
            <input type="text" name="lastName" value="${escapeHtml(patient?.lastName || '')}" required />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Date of Birth <span class="required">*</span></label>
            <input type="date" name="dateOfBirth" value="${dob}" required max="${new Date().toISOString().slice(0, 10)}" />
          </div>
          <div class="form-group">
            <label>Gender <span class="required">*</span></label>
            <select name="gender" required>
              <option value="">Select gender</option>
              <option value="MALE" ${patient?.gender === 'MALE' ? 'selected' : ''}>Male</option>
              <option value="FEMALE" ${patient?.gender === 'FEMALE' ? 'selected' : ''}>Female</option>
              <option value="OTHER" ${patient?.gender === 'OTHER' ? 'selected' : ''}>Other</option>
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Blood Group</label>
            <select name="bloodGroup">
              <option value="">Unknown</option>
              ${['A_POS', 'A_NEG', 'B_POS', 'B_NEG', 'AB_POS', 'AB_NEG', 'O_POS', 'O_NEG'].map((bg) => `<option value="${bg}" ${patient?.bloodGroup === bg ? 'selected' : ''}>${bg.replace('_POS', '+').replace('_NEG', '-')}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Phone</label>
            <input type="text" name="phone" value="${escapeHtml(patient?.phone || '')}" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Email</label>
            <input type="email" name="email" value="${escapeHtml(patient?.email || '')}" />
          </div>
          <div class="form-group">
            <label>Address</label>
            <input type="text" name="address" value="${escapeHtml(patient?.address || '')}" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Emergency Contact Name</label>
            <input type="text" name="emergencyContactName" value="${escapeHtml(patient?.emergencyContactName || '')}" />
          </div>
          <div class="form-group">
            <label>Emergency Contact Phone</label>
            <input type="text" name="emergencyContactPhone" value="${escapeHtml(patient?.emergencyContactPhone || '')}" />
          </div>
        </div>
      </form>
    `,
    footerHtml: `
      <button class="btn btn-secondary" id="cancel-btn">Cancel</button>
      <button class="btn btn-primary" id="save-btn">${isEdit ? 'Save Changes' : 'Register Patient'}</button>
    `,
  });

  overlay.querySelector('#cancel-btn').addEventListener('click', closeModal);
  overlay.querySelector('#save-btn').addEventListener('click', async () => {
    const form = document.getElementById('patient-form');
    if (!form.reportValidity()) return;

    const formData = new FormData(form);
    const payload = Object.fromEntries(formData.entries());
    Object.keys(payload).forEach((k) => { if (payload[k] === '') delete payload[k]; });

    const saveBtn = overlay.querySelector('#save-btn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';

    try {
      if (isEdit) {
        await Api.put(`/patients/${patient.id}`, payload);
        showToast('Patient updated successfully.', 'success');
      } else {
        await Api.post('/patients', payload);
        showToast('Patient registered successfully.', 'success');
      }
      closeModal();
      loadPatients();
    } catch (err) {
      showApiError(err, 'Unable to save patient.');
      saveBtn.disabled = false;
      saveBtn.textContent = isEdit ? 'Save Changes' : 'Register Patient';
    }
  });
}
