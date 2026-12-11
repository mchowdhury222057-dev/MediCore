const user = initLayout({ activeKey: 'wards', pageTitle: 'Wards & beds' });
const canManageWards = user && user.role === 'SUPER_ADMIN';
const canAdmit = user && (user.role === 'ADMIN' || user.role === 'DOCTOR');
let wards = [];
let admissionsByBed = {};
let patients = [];
let doctors = [];

if (user) {
  if (canManageWards) {
    document.getElementById('add-ward-btn').hidden = false;
    document.getElementById('add-ward-btn').addEventListener('click', () => openWardModal());
  }
  if (canAdmit) {
    Promise.all([Api.get('/patients', { limit: 200 }), Api.get('/doctors', { limit: 200 })]).then(([p, d]) => {
      patients = p.data;
      doctors = d.data;
    }).catch(() => {});
  }
  loadAll();
}

async function loadAll() {
  try {
    const [wardsRes, admissionsRes] = await Promise.all([
      Api.get('/wards'),
      Api.get('/admissions', { status: 'ADMITTED', limit: 200 }),
    ]);
    wards = wardsRes.data;
    admissionsByBed = {};
    admissionsRes.data.forEach((a) => { admissionsByBed[a.bedId] = a; });
    renderWards();
  } catch (err) {
    document.getElementById('wards-container').innerHTML = `<div class="empty-state">Unable to load ward data.</div>`;
    showApiError(err, 'Unable to load ward data.');
  }
}

function renderWards() {
  document.getElementById('bed-legend').innerHTML = renderBedLegend();
  const container = document.getElementById('wards-container');
  if (wards.length === 0) {
    container.innerHTML = `<div class="card"><div class="empty-state"><div class="icon">${icon('bed', { size: 26 })}</div>No wards configured yet.</div></div>`;
    return;
  }
  container.innerHTML = wards.map((ward) => {
    const { occupied } = summarizeBeds([ward]);
    return `
      <div class="card ward-block">
        <div class="ward-block-title">
          <div>
            <h3 style="margin-bottom:2px;">${escapeHtml(ward.name)}</h3>
            <div class="ward-meta"><strong class="num">${occupied} of ${ward.beds.length}</strong> beds occupied<span>${escapeHtml(sentenceCase(ward.wardType))}</span><span>Floor ${escapeHtml(ward.floor || '-')}</span></div>
          </div>
          ${canManageWards ? `
            <div class="row-actions">
              <button class="btn btn-sm btn-secondary" data-add-bed="${ward.id}">${icon('plus', { size: 16 })} Add bed</button>
              <button class="btn btn-sm btn-secondary" data-edit-ward="${ward.id}">${icon('edit', { size: 16 })} Edit ward</button>
              <button class="btn btn-sm btn-outline-danger" data-delete-ward="${ward.id}">${icon('trash', { size: 16 })} Delete</button>
            </div>` : ''}
        </div>
        <div class="bed-grid">
          ${ward.beds.length ? sortBeds(ward.beds).map((bed) => {
            const admission = admissionsByBed[bed.id];
            const who = bed.status === 'OCCUPIED' && admission
              ? `${escapeHtml(admission.patient.firstName)} ${escapeHtml((admission.patient.lastName || '').charAt(0))}.`
              : BED_STATUS_LABEL[bed.status] || escapeHtml(sentenceCase(bed.status));
            return `
            <button type="button" class="bed-tile ${bed.status.toLowerCase()}" data-bed="${bed.id}" aria-label="Bed ${escapeHtml(bed.bedNumber)}, ${BED_STATUS_LABEL[bed.status] || ''}">
              <span class="bed-number">Bed ${escapeHtml(bed.bedNumber)}</span>
              <span class="bed-status">${who}</span>
            </button>`;
          }).join('') : '<p class="text-muted text-sm">No beds in this ward yet.</p>'}
        </div>
      </div>
    `;
  }).join('');

  container.querySelectorAll('[data-bed]').forEach((tile) => tile.addEventListener('click', () => handleBedClick(tile.dataset.bed)));
  if (canManageWards) {
    container.querySelectorAll('[data-edit-ward]').forEach((btn) => btn.addEventListener('click', () => openWardModal(wards.find((w) => w.id === btn.dataset.editWard))));
    container.querySelectorAll('[data-delete-ward]').forEach((btn) => btn.addEventListener('click', () => deleteWard(btn.dataset.deleteWard)));
    container.querySelectorAll('[data-add-bed]').forEach((btn) => btn.addEventListener('click', () => openBedModal(btn.dataset.addBed)));
  }
}

function findBed(bedId) {
  for (const ward of wards) {
    const bed = ward.beds.find((b) => b.id === bedId);
    if (bed) return { bed, ward };
  }
  return null;
}

function handleBedClick(bedId) {
  const found = findBed(bedId);
  if (!found) return;
  const { bed, ward } = found;

  if (bed.status === 'AVAILABLE') {
    if (canAdmit) openAdmitModal(bed, ward);
    else if (canManageWards) openBedStatusModal(bed);
    return;
  }
  if (bed.status === 'OCCUPIED') {
    openOccupiedBedModal(bed, ward);
    return;
  }
  if (canManageWards) openBedStatusModal(bed);
}

function openOccupiedBedModal(bed, ward) {
  const admission = admissionsByBed[bed.id];
  const body = admission ? `
    <div class="info-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px;">
      <div><div class="text-sm text-muted">Patient</div><div>${escapeHtml(admission.patient.firstName)} ${escapeHtml(admission.patient.lastName)}</div></div>
      <div><div class="text-sm text-muted">Doctor</div><div>Dr. ${escapeHtml(admission.doctor.firstName)} ${escapeHtml(admission.doctor.lastName)}</div></div>
      <div><div class="text-sm text-muted">Admitted</div><div>${formatDate(admission.admissionDate)}</div></div>
      <div><div class="text-sm text-muted">Reason</div><div>${escapeHtml(admission.reason || '-')}</div></div>
    </div>
  ` : `<p class="text-muted">Occupancy details unavailable.</p>`;

  const overlay = openModal({
    title: `${escapeHtml(ward.name)}, bed ${escapeHtml(bed.bedNumber)}`,
    bodyHtml: body,
    footerHtml: canAdmit && admission ? `
      <button class="btn btn-secondary" id="close-btn">Close</button>
      <button class="btn btn-secondary" id="transfer-btn">Transfer</button>
      <button class="btn btn-danger" id="discharge-btn">Discharge</button>
    ` : `<button class="btn btn-secondary" id="close-btn">Close</button>`,
  });
  overlay.querySelector('#close-btn').addEventListener('click', closeModal);
  overlay.querySelector('#discharge-btn')?.addEventListener('click', async () => {
    const confirmed = await confirmDialog({ message: `Discharge ${escapeHtml(admission.patient.firstName)} ${escapeHtml(admission.patient.lastName)}? The bed will become available.`, confirmLabel: 'Discharge' });
    if (!confirmed) return;
    try {
      await Api.patch(`/admissions/${admission.id}/discharge`, {});
      showToast('Patient discharged successfully.', 'success');
      closeModal();
      loadAll();
    } catch (err) {
      showApiError(err, 'Unable to discharge patient.');
    }
  });
  overlay.querySelector('#transfer-btn')?.addEventListener('click', () => openTransferModal(admission));
}

function openTransferModal(admission) {
  const availableBeds = [];
  wards.forEach((w) => w.beds.forEach((b) => { if (b.status === 'AVAILABLE') availableBeds.push({ ...b, wardName: w.name, wardId: w.id }); }));

  const overlay = openModal({
    title: 'Transfer Patient',
    bodyHtml: `
      <form id="transfer-form" novalidate>
        <div class="form-group"><label>New Bed <span class="required">*</span></label>
          <select name="bedId" required>
            <option value="">Select bed</option>
            ${availableBeds.map((b) => `<option value="${b.id}" data-ward="${b.wardId}">${escapeHtml(b.wardName)} - Bed ${escapeHtml(b.bedNumber)}</option>`).join('')}
          </select>
        </div>
      </form>
    `,
    footerHtml: `<button class="btn btn-secondary" id="cancel-btn">Cancel</button><button class="btn btn-primary" id="save-btn">Transfer</button>`,
  });
  overlay.querySelector('#cancel-btn').addEventListener('click', closeModal);
  overlay.querySelector('#save-btn').addEventListener('click', async () => {
    const form = document.getElementById('transfer-form');
    if (!form.reportValidity()) return;
    const wardId = form.bedId.selectedOptions[0].dataset.ward;
    const saveBtn = overlay.querySelector('#save-btn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Transferring...';
    try {
      await Api.put(`/admissions/${admission.id}`, { bedId: form.bedId.value, wardId });
      showToast('Patient transferred successfully.', 'success');
      closeModal();
      loadAll();
    } catch (err) {
      showApiError(err, 'Unable to transfer patient.');
      saveBtn.disabled = false;
      saveBtn.textContent = 'Transfer';
    }
  });
}

function openAdmitModal(bed, ward) {
  const patientOptions = patients.map((p) => `<option value="${p.id}">${escapeHtml(p.firstName)} ${escapeHtml(p.lastName)} (${p.patientCode})</option>`).join('');
  const doctorOptions = doctors.map((d) => `<option value="${d.id}">Dr. ${escapeHtml(d.firstName)} ${escapeHtml(d.lastName)}</option>`).join('');

  const overlay = openModal({
    title: `Admit Patient - ${escapeHtml(ward.name)}, Bed ${escapeHtml(bed.bedNumber)}`,
    bodyHtml: `
      <form id="admit-form" novalidate>
        <div class="form-group"><label>Patient <span class="required">*</span></label><select name="patientId" required><option value="">Select patient</option>${patientOptions}</select></div>
        <div class="form-group"><label>Attending Doctor <span class="required">*</span></label><select name="doctorId" required><option value="">Select doctor</option>${doctorOptions}</select></div>
        <div class="form-group"><label>Reason for Admission</label><textarea name="reason"></textarea></div>
      </form>
    `,
    footerHtml: `<button class="btn btn-secondary" id="cancel-btn">Cancel</button><button class="btn btn-primary" id="save-btn">Admit Patient</button>`,
  });
  overlay.querySelector('#cancel-btn').addEventListener('click', closeModal);
  overlay.querySelector('#save-btn').addEventListener('click', async () => {
    const form = document.getElementById('admit-form');
    if (!form.reportValidity()) return;
    const payload = Object.fromEntries(new FormData(form).entries());
    payload.wardId = ward.id;
    payload.bedId = bed.id;
    const saveBtn = overlay.querySelector('#save-btn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Admitting...';
    try {
      await Api.post('/admissions', payload);
      showToast('Patient admitted successfully.', 'success');
      closeModal();
      loadAll();
    } catch (err) {
      showApiError(err, 'Unable to admit patient.');
      saveBtn.disabled = false;
      saveBtn.textContent = 'Admit Patient';
    }
  });
}

function openBedStatusModal(bed) {
  const overlay = openModal({
    title: `Bed ${escapeHtml(bed.bedNumber)} Status`,
    bodyHtml: `
      <form id="bed-status-form">
        <div class="form-group"><label>Status</label>
          <select name="status">
            <option value="AVAILABLE" ${bed.status === 'AVAILABLE' ? 'selected' : ''}>Available</option>
            <option value="MAINTENANCE" ${bed.status === 'MAINTENANCE' ? 'selected' : ''}>Maintenance</option>
            <option value="RESERVED" ${bed.status === 'RESERVED' ? 'selected' : ''}>Reserved</option>
          </select>
        </div>
      </form>
    `,
    footerHtml: `<button class="btn btn-secondary" id="cancel-btn">Cancel</button><button class="btn btn-primary" id="save-btn">Update Status</button>`,
  });
  overlay.querySelector('#cancel-btn').addEventListener('click', closeModal);
  overlay.querySelector('#save-btn').addEventListener('click', async () => {
    const status = document.querySelector('#bed-status-form [name=status]').value;
    try {
      await Api.patch(`/beds/${bed.id}/status`, { status });
      showToast('Bed status updated.', 'success');
      closeModal();
      loadAll();
    } catch (err) {
      showApiError(err, 'Unable to update bed status.');
    }
  });
}

function openWardModal(ward) {
  const isEdit = Boolean(ward);
  const overlay = openModal({
    title: isEdit ? 'Edit Ward' : 'Add Ward',
    bodyHtml: `
      <form id="ward-form" novalidate>
        <div class="form-group"><label>Name <span class="required">*</span></label><input type="text" name="name" value="${escapeHtml(ward?.name || '')}" required /></div>
        <div class="form-group"><label>Ward Type <span class="required">*</span></label>
          <select name="wardType" required>
            ${['GENERAL', 'ICU', 'PRIVATE', 'SEMI_PRIVATE', 'EMERGENCY', 'PEDIATRIC', 'MATERNITY'].map((t) => `<option value="${t}" ${ward?.wardType === t ? 'selected' : ''}>${t}</option>`).join('')}
          </select>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Floor</label><input type="text" name="floor" value="${escapeHtml(ward?.floor || '')}" /></div>
          <div class="form-group"><label>Capacity <span class="required">*</span></label><input type="number" name="capacity" min="1" value="${ward?.capacity || ''}" required /></div>
        </div>
      </form>
    `,
    footerHtml: `<button class="btn btn-secondary" id="cancel-btn">Cancel</button><button class="btn btn-primary" id="save-btn">${isEdit ? 'Save Changes' : 'Add Ward'}</button>`,
  });
  overlay.querySelector('#cancel-btn').addEventListener('click', closeModal);
  overlay.querySelector('#save-btn').addEventListener('click', async () => {
    const form = document.getElementById('ward-form');
    if (!form.reportValidity()) return;
    const payload = Object.fromEntries(new FormData(form).entries());
    const saveBtn = overlay.querySelector('#save-btn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
    try {
      if (isEdit) await Api.put(`/wards/${ward.id}`, payload);
      else await Api.post('/wards', payload);
      showToast(isEdit ? 'Ward updated successfully.' : 'Ward created successfully.', 'success');
      closeModal();
      loadAll();
    } catch (err) {
      showApiError(err, 'Unable to save ward.');
      saveBtn.disabled = false;
      saveBtn.textContent = isEdit ? 'Save Changes' : 'Add Ward';
    }
  });
}

async function deleteWard(id) {
  const confirmed = await confirmDialog({ message: 'Delete this ward? All its beds must be empty and removed first.' });
  if (!confirmed) return;
  try {
    await Api.delete(`/wards/${id}`);
    showToast('Ward deleted successfully.', 'success');
    loadAll();
  } catch (err) {
    showApiError(err, 'Unable to delete ward.');
  }
}

function openBedModal(wardId) {
  const overlay = openModal({
    title: 'Add Bed',
    bodyHtml: `<form id="add-bed-form"><div class="form-group"><label>Bed Number <span class="required">*</span></label><input type="text" name="bedNumber" required /></div></form>`,
    footerHtml: `<button class="btn btn-secondary" id="cancel-btn">Cancel</button><button class="btn btn-primary" id="save-btn">Add Bed</button>`,
  });
  overlay.querySelector('#cancel-btn').addEventListener('click', closeModal);
  overlay.querySelector('#save-btn').addEventListener('click', async () => {
    const form = document.getElementById('add-bed-form');
    if (!form.reportValidity()) return;
    try {
      await Api.post('/beds', { wardId, bedNumber: form.bedNumber.value });
      showToast('Bed added successfully.', 'success');
      closeModal();
      loadAll();
    } catch (err) {
      showApiError(err, 'Unable to add bed.');
    }
  });
}
