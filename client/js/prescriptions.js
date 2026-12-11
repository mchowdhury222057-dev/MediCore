const user = initLayout({ activeKey: 'prescriptions', pageTitle: 'Prescriptions' });
const state = { page: 1, status: '' };
const canWrite = user && user.role === 'DOCTOR';
let patients = [];
let medicines = [];
let currentDoctor = null;
let itemCounter = 0;

if (user) {
  if (canWrite) {
    document.getElementById('add-rx-btn').hidden = false;
    document.getElementById('add-rx-btn').addEventListener('click', () => openRxModal());
    Api.get('/doctors', { search: user.email }).then((res) => {
      currentDoctor = res.data.find((d) => d.email === user.email) || res.data[0];
    }).catch(() => {});
  }
  document.getElementById('status-filter').addEventListener('change', (e) => { state.status = e.target.value; state.page = 1; load(); });
  Promise.all([Api.get('/patients', { limit: 200 }), Api.get('/medicines', { limit: 200 })]).then(([p, m]) => {
    patients = p.data;
    medicines = m.data;
  }).catch(() => {});
  load();
}

async function load() {
  const tbody = document.getElementById('rx-tbody');
  tbody.innerHTML = `<tr><td colspan="7"><div class="loading-row"><div class="spinner"></div> Loading prescriptions...</div></td></tr>`;
  try {
    const res = await Api.get('/prescriptions', { status: state.status, page: state.page, limit: 10 });
    if (res.data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><div class="icon">${icon('prescription', { size: 26 })}</div>No prescriptions found.</div></td></tr>`;
    } else {
      tbody.innerHTML = res.data.map((rx) => `
        <tr>
          <td class="cell-primary">${rx.prescriptionCode}</td>
          <td>${escapeHtml(rx.patient.firstName)} ${escapeHtml(rx.patient.lastName)}</td>
          <td>Dr. ${escapeHtml(rx.doctor.firstName)} ${escapeHtml(rx.doctor.lastName)}</td>
          <td class="cell-muted">${formatDate(rx.prescriptionDate)}</td>
          <td>${rx.items.length} item(s)</td>
          <td>${statusBadge(rx.status)}</td>
          <td>
            <div class="row-actions">
              <button class="btn btn-sm btn-secondary" data-print="${rx.id}">Print</button>
              ${canWrite && rx.status === 'ACTIVE' ? `<button class="btn btn-sm btn-outline-danger" data-cancel="${rx.id}">Cancel</button>` : ''}
            </div>
          </td>
        </tr>
      `).join('');
      tbody.querySelectorAll('[data-print]').forEach((btn) => btn.addEventListener('click', () => printPrescription(btn.dataset.print)));
      tbody.querySelectorAll('[data-cancel]').forEach((btn) => btn.addEventListener('click', () => cancelRx(btn.dataset.cancel)));
    }
    renderPagination(document.getElementById('pagination-container'), res.meta, (page) => { state.page = page; load(); });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state">Unable to load prescriptions.</div></td></tr>`;
    showApiError(err, 'Unable to load prescriptions.');
  }
}

async function cancelRx(id) {
  const confirmed = await confirmDialog({ message: 'Cancel this prescription?' });
  if (!confirmed) return;
  try {
    await Api.patch(`/prescriptions/${id}/status`, { status: 'CANCELLED' });
    showToast('Prescription cancelled.', 'success');
    load();
  } catch (err) {
    showApiError(err, 'Unable to cancel prescription.');
  }
}

async function printPrescription(id) {
  try {
    const res = await Api.get(`/prescriptions/${id}`);
    const rx = res.data;
    const win = window.open('', '_blank', 'width=800,height=900');
    win.document.write(`
      <html><head><title>Prescription ${rx.prescriptionCode}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 40px; color: #1e293b; }
        h1 { color: #2563eb; margin-bottom: 0; }
        .meta { margin: 16px 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 14px; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th, td { border: 1px solid #e2e8f0; padding: 8px 10px; text-align: left; font-size: 13px; }
        th { background: #f8fafc; }
        .signature { margin-top: 80px; text-align: right; }
        .signature .line { border-top: 1px solid #1e293b; width: 220px; display: inline-block; margin-bottom: 4px; }
      </style>
      </head><body>
        <h1>MediCore Hospital</h1>
        <div>Smarter Hospital Management, Better Patient Care.</div>
        <hr />
        <div class="meta">
          <div><strong>Prescription:</strong> ${rx.prescriptionCode}</div>
          <div><strong>Date:</strong> ${formatDate(rx.prescriptionDate)}</div>
          <div><strong>Patient:</strong> ${rx.patient.firstName} ${rx.patient.lastName} (${rx.patient.patientCode})</div>
          <div><strong>Doctor:</strong> Dr. ${rx.doctor.firstName} ${rx.doctor.lastName}</div>
        </div>
        <table>
          <thead><tr><th>Medicine</th><th>Dosage</th><th>Frequency</th><th>Duration</th><th>Qty</th><th>Instructions</th></tr></thead>
          <tbody>
            ${rx.items.map((i) => `<tr><td>${i.medicine.name}</td><td>${i.dosage}</td><td>${i.frequency}</td><td>${i.duration}</td><td>${i.quantity}</td><td>${i.instructions || '-'}</td></tr>`).join('')}
          </tbody>
        </table>
        ${rx.notes ? `<p><strong>Notes:</strong> ${rx.notes}</p>` : ''}
        <div class="signature"><span class="line"></span><br/>Doctor's Signature</div>
      </body></html>
    `);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 300);
  } catch (err) {
    showApiError(err, 'Unable to load prescription for printing.');
  }
}

function openRxModal() {
  itemCounter = 0;
  const patientOptions = patients.map((p) => `<option value="${p.id}">${escapeHtml(p.firstName)} ${escapeHtml(p.lastName)} (${p.patientCode})</option>`).join('');

  const overlay = openModal({
    title: 'New Prescription',
    size: 'modal-lg',
    bodyHtml: `
      <form id="rx-form" novalidate>
        <div class="form-group"><label>Patient <span class="required">*</span></label><select name="patientId" required><option value="">Select patient</option>${patientOptions}</select></div>
        <label>Medicines <span class="required">*</span></label>
        <div class="repeatable-items" id="rx-items"></div>
        <button type="button" class="btn btn-sm btn-secondary" id="add-item-btn" style="margin-top:10px;">+ Add Medicine</button>
        <div class="form-group" style="margin-top:16px;"><label>Notes</label><textarea name="notes"></textarea></div>
      </form>
    `,
    footerHtml: `<button class="btn btn-secondary" id="cancel-btn">Cancel</button><button class="btn btn-primary" id="save-btn">Save Prescription</button>`,
  });

  addRxItemRow(overlay);
  overlay.querySelector('#add-item-btn').addEventListener('click', () => addRxItemRow(overlay));
  overlay.querySelector('#cancel-btn').addEventListener('click', closeModal);
  overlay.querySelector('#save-btn').addEventListener('click', async () => {
    const form = document.getElementById('rx-form');
    if (!form.reportValidity()) return;

    const patientId = form.patientId.value;
    const items = [];
    overlay.querySelectorAll('.repeatable-item').forEach((row) => {
      items.push({
        medicineId: row.querySelector('[name=medicineId]').value,
        dosage: row.querySelector('[name=dosage]').value,
        frequency: row.querySelector('[name=frequency]').value,
        duration: row.querySelector('[name=duration]').value,
        quantity: Number(row.querySelector('[name=quantity]').value),
        instructions: row.querySelector('[name=instructions]').value,
      });
    });

    if (items.some((i) => !i.medicineId || !i.dosage || !i.frequency || !i.duration || !i.quantity || i.quantity <= 0)) {
      showToast('Please complete all medicine fields with a quantity greater than zero.', 'error');
      return;
    }
    if (!currentDoctor) {
      showToast('Unable to determine your doctor profile.', 'error');
      return;
    }

    const saveBtn = overlay.querySelector('#save-btn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
    try {
      await Api.post('/prescriptions', { patientId, doctorId: currentDoctor.id, notes: form.notes.value, items });
      showToast('Prescription created successfully.', 'success');
      closeModal();
      load();
    } catch (err) {
      showApiError(err, 'Unable to create prescription.');
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Prescription';
    }
  });
}

function addRxItemRow(overlay) {
  itemCounter += 1;
  const medicineOptions = medicines.map((m) => `<option value="${m.id}">${escapeHtml(m.name)} (${m.stockQuantity} in stock)</option>`).join('');
  const row = document.createElement('div');
  row.className = 'repeatable-item';
  row.innerHTML = `
    ${itemCounter > 1 ? `<button type="button" class="btn btn-sm btn-outline-danger remove-item-btn">&times;</button>` : ''}
    <div class="form-row">
      <div class="form-group"><label>Medicine</label><select name="medicineId"><option value="">Select medicine</option>${medicineOptions}</select></div>
      <div class="form-group"><label>Dosage</label><input type="text" name="dosage" placeholder="e.g. 500mg" /></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>Frequency</label><input type="text" name="frequency" placeholder="e.g. Twice daily" /></div>
      <div class="form-group"><label>Duration</label><input type="text" name="duration" placeholder="e.g. 7 days" /></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>Quantity</label><input type="number" name="quantity" min="1" /></div>
      <div class="form-group"><label>Instructions</label><input type="text" name="instructions" placeholder="e.g. After meals" /></div>
    </div>
  `;
  const removeBtn = row.querySelector('.remove-item-btn');
  if (removeBtn) removeBtn.addEventListener('click', () => row.remove());
  overlay.querySelector('#rx-items').appendChild(row);
}
