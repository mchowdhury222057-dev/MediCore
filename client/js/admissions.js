const user = initLayout({ activeKey: 'admissions', pageTitle: 'Admissions' });
const state = { page: 1, search: '', status: '' };
const canDischarge = user && (user.role === 'ADMIN' || user.role === 'DOCTOR');

if (user) {
  document.getElementById('search-input').addEventListener('input', debounce((e) => { state.search = e.target.value.trim(); state.page = 1; load(); }));
  document.getElementById('status-filter').addEventListener('change', (e) => { state.status = e.target.value; state.page = 1; load(); });
  load();
}

async function load() {
  const tbody = document.getElementById('admissions-tbody');
  tbody.innerHTML = `<tr><td colspan="7"><div class="loading-row"><div class="spinner"></div> Loading admissions...</div></td></tr>`;
  try {
    const res = await Api.get('/admissions', { search: state.search, status: state.status, page: state.page, limit: 10 });
    if (res.data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><div class="icon">${icon('admission', { size: 26 })}</div>No admissions found.</div></td></tr>`;
    } else {
      tbody.innerHTML = res.data.map((a) => `
        <tr>
          <td class="cell-primary">${a.admissionCode}</td>
          <td>${escapeHtml(a.patient.firstName)} ${escapeHtml(a.patient.lastName)}</td>
          <td>${escapeHtml(a.ward.name)}, Bed ${escapeHtml(a.bed.bedNumber)}</td>
          <td>Dr. ${escapeHtml(a.doctor.firstName)} ${escapeHtml(a.doctor.lastName)}</td>
          <td class="cell-muted">${formatDate(a.admissionDate)}</td>
          <td>${statusBadge(a.status)}</td>
          <td>
            ${canDischarge && a.status === 'ADMITTED' ? `<button class="btn btn-sm btn-danger" data-discharge="${a.id}">Discharge</button>` : `<button class="btn btn-sm btn-secondary" data-view="${a.id}">View</button>`}
          </td>
        </tr>
      `).join('');
      tbody.querySelectorAll('[data-discharge]').forEach((btn) => btn.addEventListener('click', () => dischargePatient(btn.dataset.discharge)));
      tbody.querySelectorAll('[data-view]').forEach((btn) => btn.addEventListener('click', () => viewAdmission(res.data.find((a) => a.id === btn.dataset.view))));
    }
    renderPagination(document.getElementById('pagination-container'), res.meta, (page) => { state.page = page; load(); });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state">Unable to load admissions.</div></td></tr>`;
    showApiError(err, 'Unable to load admissions.');
  }
}

async function dischargePatient(id) {
  const confirmed = await confirmDialog({ message: 'Discharge this patient? The bed will be released and become available.', confirmLabel: 'Discharge' });
  if (!confirmed) return;
  try {
    await Api.patch(`/admissions/${id}/discharge`, {});
    showToast('Patient discharged successfully.', 'success');
    load();
  } catch (err) {
    showApiError(err, 'Unable to discharge patient.');
  }
}

function viewAdmission(a) {
  openModal({
    title: a.admissionCode,
    bodyHtml: `
      <div class="info-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
        <div><div class="text-sm text-muted">Patient</div><div>${escapeHtml(a.patient.firstName)} ${escapeHtml(a.patient.lastName)}</div></div>
        <div><div class="text-sm text-muted">Doctor</div><div>Dr. ${escapeHtml(a.doctor.firstName)} ${escapeHtml(a.doctor.lastName)}</div></div>
        <div><div class="text-sm text-muted">Ward / Bed</div><div>${escapeHtml(a.ward.name)}, Bed ${escapeHtml(a.bed.bedNumber)}</div></div>
        <div><div class="text-sm text-muted">Status</div><div>${statusBadge(a.status)}</div></div>
        <div><div class="text-sm text-muted">Admitted</div><div>${formatDate(a.admissionDate)}</div></div>
        <div><div class="text-sm text-muted">Discharged</div><div>${a.dischargeDate ? formatDate(a.dischargeDate) : '-'}</div></div>
      </div>
      <div class="form-group" style="margin-top:14px;"><label>Reason</label><p>${escapeHtml(a.reason || '-')}</p></div>
    `,
    footerHtml: `<button class="btn btn-secondary" id="close-btn">Close</button>`,
  }).querySelector('#close-btn').addEventListener('click', closeModal);
}
