const user = initLayout({ activeKey: 'appointments', pageTitle: 'Appointments' });
const state = { page: 1, date: '', doctorId: '', status: '', view: 'table' };
const canWrite = user && (user.role === 'ADMIN' || user.role === 'DOCTOR');
let doctors = [];
let patients = [];
let departments = [];

if (user) {
  if (canWrite) {
    document.getElementById('add-appt-btn').hidden = false;
    document.getElementById('add-appt-btn').addEventListener('click', () => openApptModal());
  }

  document.getElementById('date-filter').addEventListener('change', (e) => { state.date = e.target.value; state.page = 1; load(); });
  document.getElementById('doctor-filter').addEventListener('change', (e) => { state.doctorId = e.target.value; state.page = 1; load(); });
  document.getElementById('status-filter').addEventListener('change', (e) => { state.status = e.target.value; state.page = 1; load(); });

  document.querySelectorAll('.view-toggle button').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.view = btn.dataset.view;
      document.querySelectorAll('.view-toggle button').forEach((b) => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      });
      document.getElementById('table-view').hidden = state.view !== 'table';
      document.getElementById('day-view').hidden = state.view !== 'day';
      load();
    });
  });

  Promise.all([Api.get('/doctors', { limit: 100 }), Api.get('/patients', { limit: 100 }), Api.get('/departments')]).then(([d, p, dep]) => {
    doctors = d.data;
    patients = p.data;
    departments = dep.data;
    const filter = document.getElementById('doctor-filter');
    doctors.forEach((doc) => {
      const opt = document.createElement('option');
      opt.value = doc.id;
      opt.textContent = `Dr. ${doc.firstName} ${doc.lastName}`;
      filter.appendChild(opt);
    });
  }).catch(() => {});

  load();
}

function clearFilters() {
  state.date = '';
  state.doctorId = '';
  state.status = '';
  state.page = 1;
  document.getElementById('date-filter').value = '';
  document.getElementById('doctor-filter').value = '';
  document.getElementById('status-filter').value = '';
  load();
}

async function load() {
  if (state.view === 'table') await loadTable();
  else await loadDayView();
}

async function loadTable() {
  const tbody = document.getElementById('appt-tbody');
  tbody.innerHTML = `<tr><td colspan="7"><div class="loading-row"><div class="spinner"></div> Loading appointments...</div></td></tr>`;
  try {
    const res = await Api.get('/appointments', { date: state.date, doctorId: state.doctorId, status: state.status, page: state.page, limit: 10 });
    if (res.data.length === 0) {
      const filtered = Boolean(state.date || state.doctorId || state.status);
      const message = state.date && !state.doctorId && !state.status
        ? `No appointments on ${formatDate(state.date)}.`
        : filtered ? 'No appointments match these filters.' : 'No appointments booked yet.';
      tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><div class="icon">${icon('calendar', { size: 26 })}</div>
        <div>${message}</div>
        ${filtered ? '<button type="button" class="btn btn-secondary btn-sm" id="clear-filters-btn">Clear filters</button>' : ''}
      </div></td></tr>`;
      document.getElementById('clear-filters-btn')?.addEventListener('click', clearFilters);
    } else {
      tbody.innerHTML = res.data.map((a) => `
        <tr>
          <td><span class="appt-when"><strong>${formatDate(a.appointmentDate)}</strong><span class="num">${escapeHtml(a.appointmentTime)}</span></span></td>
          <td>${personCell(`${a.patient.firstName} ${a.patient.lastName}`)}</td>
          <td>Dr. ${escapeHtml(a.doctor.firstName)} ${escapeHtml(a.doctor.lastName)}</td>
          <td>${escapeHtml(a.department.name)}</td>
          <td class="cell-muted">${escapeHtml(a.appointmentCode)}</td>
          <td>${statusBadge(a.status)}</td>
          <td>${canWrite ? renderStatusActions(a) : ''}</td>
        </tr>
      `).join('');
      wireStatusActions();
    }
    renderPagination(document.getElementById('pagination-container'), res.meta, (page) => { state.page = page; loadTable(); });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state">Unable to load appointments.</div></td></tr>`;
    showApiError(err, 'Unable to load appointments.');
  }
}

async function loadDayView() {
  const container = document.getElementById('day-view');
  container.innerHTML = `<div class="loading-row"><div class="spinner"></div> Loading...</div>`;
  const date = state.date || new Date().toISOString().slice(0, 10);
  try {
    const res = await Api.get('/appointments', { date, doctorId: state.doctorId, status: state.status, limit: 100 });
    if (res.data.length === 0) {
      container.innerHTML = `<div class="empty-state"><div class="icon">${icon('calendar', { size: 26 })}</div>No appointments on ${formatDate(date)}.</div>`;
      return;
    }
    const sorted = [...res.data].sort((a, b) => a.appointmentTime.localeCompare(b.appointmentTime));
    container.innerHTML = sorted.map((a) => `
      <div class="day-slot slot-${a.status.toLowerCase()}">
        <div class="slot-time num">${escapeHtml(a.appointmentTime)}</div>
        <div style="flex:1;">
          <div class="flex justify-between items-center">
            <strong>${escapeHtml(a.patient.firstName)} ${escapeHtml(a.patient.lastName)}</strong>
            ${statusBadge(a.status)}
          </div>
          <div class="text-sm text-muted">Dr. ${escapeHtml(a.doctor.firstName)} ${escapeHtml(a.doctor.lastName)}, ${escapeHtml(a.department.name)}</div>
          <div class="text-sm text-muted">${escapeHtml(a.reason || 'No reason given')}</div>
        </div>
        ${canWrite ? `<div class="row-actions">${renderStatusActions(a)}</div>` : ''}
      </div>
    `).join('');
    wireStatusActions();
  } catch (err) {
    container.innerHTML = `<div class="empty-state">Unable to load appointments.</div>`;
    showApiError(err, 'Unable to load appointments.');
  }
}

function renderStatusActions(a) {
  if (['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(a.status)) {
    return `<span class="text-muted text-sm">No further action</span>`;
  }
  const buttons = [];
  if (a.status === 'SCHEDULED') buttons.push(`<button class="btn btn-sm btn-secondary" data-status="${a.id}:CONFIRMED">Confirm</button>`);
  buttons.push(`<button class="btn btn-sm btn-success" data-status="${a.id}:COMPLETED">Complete</button>`);
  buttons.push(`<button class="btn btn-sm btn-outline-danger" data-status="${a.id}:CANCELLED">Cancel</button>`);
  return `<div class="row-actions">${buttons.join('')}</div>`;
}

function wireStatusActions() {
  document.querySelectorAll('[data-status]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const [id, status] = btn.dataset.status.split(':');
      if (status === 'CANCELLED') {
        const confirmed = await confirmDialog({ title: 'Cancel this appointment?', message: 'The patient and doctor will be notified.', confirmLabel: 'Cancel appointment' });
        if (!confirmed) return;
      }
      try {
        await Api.patch(`/appointments/${id}/status`, { status });
        showToast(`Appointment marked as ${sentenceCase(status).toLowerCase()}.`, 'success');
        load();
      } catch (err) {
        showApiError(err, 'Unable to update appointment status.');
      }
    });
  });
}

function openApptModal() {
  const patientOptions = patients.map((p) => `<option value="${p.id}">${escapeHtml(p.firstName)} ${escapeHtml(p.lastName)} (${p.patientCode})</option>`).join('');
  const doctorOptions = doctors.map((d) => `<option value="${d.id}" data-dept="${d.departmentId || ''}">Dr. ${escapeHtml(d.firstName)} ${escapeHtml(d.lastName)} - ${escapeHtml(d.specialization)}</option>`).join('');
  const deptOptions = departments.map((d) => `<option value="${d.id}">${escapeHtml(d.name)}</option>`).join('');

  const overlay = openModal({
    title: 'Book an appointment',
    size: 'modal-lg',
    bodyHtml: `
      <form id="appt-form" novalidate>
        <div class="form-group"><label>Patient <span class="required">*</span></label><select name="patientId" required><option value="">Select patient</option>${patientOptions}</select></div>
        <div class="form-row">
          <div class="form-group"><label>Doctor <span class="required">*</span></label><select name="doctorId" id="appt-doctor" required><option value="">Select doctor</option>${doctorOptions}</select></div>
          <div class="form-group"><label>Department <span class="required">*</span></label><select name="departmentId" id="appt-department" required><option value="">Select department</option>${deptOptions}</select></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Date <span class="required">*</span></label><input type="date" name="appointmentDate" required min="${new Date().toISOString().slice(0, 10)}" /></div>
          <div class="form-group"><label>Time <span class="required">*</span></label><input type="time" name="appointmentTime" required /></div>
        </div>
        <div class="form-group"><label>Reason</label><input type="text" name="reason" placeholder="e.g. Follow-up consultation" /></div>
        <div class="form-group"><label>Notes</label><textarea name="notes"></textarea></div>
      </form>
    `,
    footerHtml: `<button class="btn btn-secondary" id="cancel-btn">Cancel</button><button class="btn btn-primary" id="save-btn">Book Appointment</button>`,
  });

  overlay.querySelector('#appt-doctor').addEventListener('change', (e) => {
    const dept = e.target.selectedOptions[0]?.dataset.dept;
    if (dept) overlay.querySelector('#appt-department').value = dept;
  });

  overlay.querySelector('#cancel-btn').addEventListener('click', closeModal);
  overlay.querySelector('#save-btn').addEventListener('click', async () => {
    const form = document.getElementById('appt-form');
    if (!form.reportValidity()) return;
    const payload = Object.fromEntries(new FormData(form).entries());
    const saveBtn = overlay.querySelector('#save-btn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Booking...';
    try {
      await Api.post('/appointments', payload);
      showToast('Appointment booked successfully.', 'success');
      closeModal();
      load();
    } catch (err) {
      showApiError(err, 'Unable to book appointment.');
      saveBtn.disabled = false;
      saveBtn.textContent = 'Book Appointment';
    }
  });
}
