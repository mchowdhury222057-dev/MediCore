const user = initLayout({ activeKey: 'medical-records', pageTitle: 'Medical Records' });
const state = { page: 1 };
const canWrite = user && user.role === 'DOCTOR';
let patients = [];
let currentDoctor = null;

if (user) {
  if (canWrite) {
    document.getElementById('add-record-btn').hidden = false;
    document.getElementById('add-record-btn').addEventListener('click', () => openRecordModal());
    Api.get(`/doctors`, { search: user.email }).then((res) => {
      currentDoctor = res.data.find((d) => d.email === user.email) || res.data[0];
    }).catch(() => {});
  }
  Api.get('/patients', { limit: 200 }).then((res) => { patients = res.data; }).catch(() => {});
  loadRecords();
}

async function loadRecords() {
  const tbody = document.getElementById('records-tbody');
  tbody.innerHTML = `<tr><td colspan="5"><div class="loading-row"><div class="spinner"></div> Loading records...</div></td></tr>`;
  try {
    const res = await Api.get('/medical-records', { page: state.page, limit: 10 });
    if (res.data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state"><div class="icon">${icon('records', { size: 26 })}</div>No medical records found.</div></td></tr>`;
    } else {
      tbody.innerHTML = res.data.map((r) => `
        <tr>
          <td class="cell-muted">${formatDate(r.recordDate)}</td>
          <td>${escapeHtml(r.patient.firstName)} ${escapeHtml(r.patient.lastName)}</td>
          <td>Dr. ${escapeHtml(r.doctor.firstName)} ${escapeHtml(r.doctor.lastName)}</td>
          <td class="cell-primary">${escapeHtml(r.diagnosis)}</td>
          <td><button class="btn btn-sm btn-secondary" data-view="${r.id}">View</button></td>
        </tr>
      `).join('');
      tbody.querySelectorAll('[data-view]').forEach((btn) => btn.addEventListener('click', () => viewRecord(btn.dataset.view)));
    }
    renderPagination(document.getElementById('pagination-container'), res.meta, (page) => { state.page = page; loadRecords(); });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state">Unable to load medical records.</div></td></tr>`;
    showApiError(err, 'Unable to load medical records.');
  }
}

async function viewRecord(id) {
  try {
    const res = await Api.get(`/medical-records/${id}`);
    const r = res.data;
    const prescriptionsHtml = r.prescriptions.length
      ? r.prescriptions.map((p) => `<div class="text-sm">${p.prescriptionCode}: ${p.items.map((i) => i.medicine.name).join(', ')}</div>`).join('')
      : '<div class="text-sm text-muted">No prescriptions linked to this record.</div>';

    openModal({
      title: 'Medical Record',
      size: 'modal-lg',
      bodyHtml: `
        <div class="info-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:16px;">
          <div><div class="text-sm text-muted">Patient</div><div>${escapeHtml(r.patient.firstName)} ${escapeHtml(r.patient.lastName)}</div></div>
          <div><div class="text-sm text-muted">Doctor</div><div>Dr. ${escapeHtml(r.doctor.firstName)} ${escapeHtml(r.doctor.lastName)}</div></div>
          <div><div class="text-sm text-muted">Date</div><div>${formatDate(r.recordDate)}</div></div>
        </div>
        <div class="form-group"><label>Diagnosis</label><p>${escapeHtml(r.diagnosis)}</p></div>
        <div class="form-group"><label>Symptoms</label><p>${escapeHtml(r.symptoms || '-')}</p></div>
        <div class="form-group"><label>Treatment</label><p>${escapeHtml(r.treatment || '-')}</p></div>
        <div class="form-group"><label>Notes</label><p>${escapeHtml(r.notes || '-')}</p></div>
        <div class="form-group"><label>Linked Prescriptions</label>${prescriptionsHtml}</div>
      `,
      footerHtml: `<button class="btn btn-secondary" id="close-btn">Close</button>`,
    }).querySelector('#close-btn').addEventListener('click', closeModal);
  } catch (err) {
    showApiError(err, 'Unable to load medical record.');
  }
}

function openRecordModal() {
  const patientOptions = patients.map((p) => `<option value="${p.id}">${escapeHtml(p.firstName)} ${escapeHtml(p.lastName)} (${p.patientCode})</option>`).join('');

  const overlay = openModal({
    title: 'New Medical Record',
    size: 'modal-lg',
    bodyHtml: `
      <form id="record-form" novalidate>
        <div class="form-group"><label>Patient <span class="required">*</span></label><select name="patientId" id="record-patient" required><option value="">Select patient</option>${patientOptions}</select></div>
        <div id="previous-records" style="margin-bottom:14px;"></div>
        <div class="form-group"><label>Diagnosis <span class="required">*</span></label><input type="text" name="diagnosis" required /></div>
        <div class="form-group"><label>Symptoms</label><textarea name="symptoms"></textarea></div>
        <div class="form-group"><label>Treatment</label><textarea name="treatment"></textarea></div>
        <div class="form-group"><label>Notes</label><textarea name="notes"></textarea></div>
      </form>
    `,
    footerHtml: `<button class="btn btn-secondary" id="cancel-btn">Cancel</button><button class="btn btn-primary" id="save-btn">Save Record</button>`,
  });

  overlay.querySelector('#record-patient').addEventListener('change', async (e) => {
    const container = overlay.querySelector('#previous-records');
    if (!e.target.value) { container.innerHTML = ''; return; }
    container.innerHTML = `<div class="text-sm text-muted">Loading previous records...</div>`;
    try {
      const res = await Api.get('/medical-records', { patientId: e.target.value, limit: 3 });
      if (res.data.length === 0) {
        container.innerHTML = `<div class="text-sm text-muted">No previous records for this patient.</div>`;
      } else {
        container.innerHTML = `<div class="form-hint" style="margin-bottom:6px;font-weight:600;">Previous records</div>` +
          res.data.map((r) => `<div class="text-sm text-muted">${formatDate(r.recordDate)} - ${escapeHtml(r.diagnosis)}</div>`).join('');
      }
    } catch (err) {
      container.innerHTML = '';
    }
  });

  overlay.querySelector('#cancel-btn').addEventListener('click', closeModal);
  overlay.querySelector('#save-btn').addEventListener('click', async () => {
    const form = document.getElementById('record-form');
    if (!form.reportValidity()) return;
    if (!currentDoctor) {
      showToast('Unable to determine your doctor profile.', 'error');
      return;
    }
    const payload = Object.fromEntries(new FormData(form).entries());
    payload.doctorId = currentDoctor.id;
    const saveBtn = overlay.querySelector('#save-btn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
    try {
      await Api.post('/medical-records', payload);
      showToast('Medical record created successfully.', 'success');
      closeModal();
      loadRecords();
    } catch (err) {
      showApiError(err, 'Unable to save medical record.');
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Record';
    }
  });
}
