const user = initLayout({ activeKey: 'laboratory', pageTitle: 'Lab Results' });
const state = { page: 1, status: '' };
const canUpdate = user && user.role === 'LAB_TECHNICIAN';

if (user) {
  document.getElementById('status-filter').addEventListener('change', (e) => { state.status = e.target.value; state.page = 1; load(); });
  load();
  loadCounts();
}

async function loadCounts() {
  try {
    const [pending, progress, completed] = await Promise.all([
      Api.get('/laboratory/results', { status: 'REQUESTED', limit: 1 }),
      Api.get('/laboratory/results', { status: 'IN_PROGRESS', limit: 1 }),
      Api.get('/laboratory/results', { status: 'COMPLETED', limit: 1 }),
    ]);
    document.getElementById('count-pending').textContent = pending.meta.total;
    document.getElementById('count-progress').textContent = progress.meta.total;
    document.getElementById('count-completed').textContent = completed.meta.total;
  } catch (err) {
    // non-critical
  }
}

async function load() {
  const tbody = document.getElementById('results-tbody');
  tbody.innerHTML = `<tr><td colspan="6"><div class="loading-row"><div class="spinner"></div> Loading results...</div></td></tr>`;
  try {
    const res = await Api.get('/laboratory/results', { status: state.status, page: state.page, limit: 10 });
    if (res.data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><div class="icon">${icon('flask', { size: 26 })}</div>No lab results found.</div></td></tr>`;
    } else {
      tbody.innerHTML = res.data.map((r) => `
        <tr>
          <td class="cell-primary">${escapeHtml(r.patient.firstName)} ${escapeHtml(r.patient.lastName)}</td>
          <td>${escapeHtml(r.laboratoryTest.name)}</td>
          <td>Dr. ${escapeHtml(r.doctor.firstName)} ${escapeHtml(r.doctor.lastName)}</td>
          <td class="cell-muted">${formatDate(r.createdAt)}</td>
          <td>${statusBadge(r.status)}</td>
          <td>
            <div class="row-actions">
              ${canUpdate && r.status !== 'COMPLETED' && r.status !== 'CANCELLED' ? `<button class="btn btn-sm btn-primary" data-update="${r.id}">Enter Result</button>` : ''}
              ${r.status === 'COMPLETED' ? `<button class="btn btn-sm btn-secondary" data-print="${r.id}">Print</button>` : ''}
            </div>
          </td>
        </tr>
      `).join('');
      tbody.querySelectorAll('[data-update]').forEach((btn) => btn.addEventListener('click', () => openUpdateModal(res.data.find((r) => r.id === btn.dataset.update))));
      tbody.querySelectorAll('[data-print]').forEach((btn) => btn.addEventListener('click', () => printReport(res.data.find((r) => r.id === btn.dataset.print))));
    }
    renderPagination(document.getElementById('pagination-container'), res.meta, (page) => { state.page = page; load(); });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state">Unable to load results.</div></td></tr>`;
    showApiError(err, 'Unable to load results.');
  }
}

function openUpdateModal(result) {
  const overlay = openModal({
    title: `Enter Result - ${result.laboratoryTest.name}`,
    bodyHtml: `
      <form id="result-form" novalidate>
        <div class="form-group"><label>Status <span class="required">*</span></label>
          <select name="status" required>
            <option value="IN_PROGRESS" ${result.status === 'IN_PROGRESS' ? 'selected' : ''}>In Progress</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
        <div class="form-group"><label>Result</label><textarea name="result">${escapeHtml(result.result || '')}</textarea></div>
        <div class="form-group"><label>Remarks</label><textarea name="remarks">${escapeHtml(result.remarks || '')}</textarea></div>
        <div class="form-hint">Normal range: ${result.laboratoryTest.normalRange || 'Not specified'}</div>
      </form>
    `,
    footerHtml: `<button class="btn btn-secondary" id="cancel-btn">Cancel</button><button class="btn btn-primary" id="save-btn">Save Result</button>`,
  });
  overlay.querySelector('#cancel-btn').addEventListener('click', closeModal);
  overlay.querySelector('#save-btn').addEventListener('click', async () => {
    const form = document.getElementById('result-form');
    if (!form.reportValidity()) return;
    const payload = Object.fromEntries(new FormData(form).entries());
    const saveBtn = overlay.querySelector('#save-btn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
    try {
      await Api.put(`/laboratory/results/${result.id}`, payload);
      showToast('Lab result updated successfully.', 'success');
      closeModal();
      load();
      loadCounts();
    } catch (err) {
      showApiError(err, 'Unable to update result.');
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Result';
    }
  });
}

function printReport(result) {
  const win = window.open('', '_blank', 'width=800,height=900');
  win.document.write(`
    <html><head><title>Lab Report - ${result.patient.firstName} ${result.patient.lastName}</title>
    <style>
      body { font-family: Arial, sans-serif; padding: 40px; color: #1e293b; }
      h1 { color: #2563eb; margin-bottom: 0; }
      .meta { margin: 16px 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 14px; }
      .result-box { border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-top: 20px; }
      .result-box .label { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; }
    </style>
    </head><body>
      <h1>MediCore Hospital</h1>
      <div>Laboratory Report</div>
      <hr />
      <div class="meta">
        <div><strong>Patient:</strong> ${result.patient.firstName} ${result.patient.lastName} (${result.patient.patientCode})</div>
        <div><strong>Date:</strong> ${formatDate(result.resultDate || result.createdAt)}</div>
        <div><strong>Requesting Doctor:</strong> Dr. ${result.doctor.firstName} ${result.doctor.lastName}</div>
        <div><strong>Test:</strong> ${result.laboratoryTest.name}</div>
      </div>
      <div class="result-box">
        <div class="label">Result</div>
        <p>${result.result || 'No result recorded'}</p>
        <div class="label">Normal Range</div>
        <p>${result.laboratoryTest.normalRange || 'Not specified'}</p>
        <div class="label">Remarks</div>
        <p>${result.remarks || '-'}</p>
      </div>
      <p style="margin-top:40px;">Lab Technician: ${result.performedBy?.name || '-'}</p>
    </body></html>
  `);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 300);
}
