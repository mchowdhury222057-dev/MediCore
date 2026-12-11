const user = initLayout({ activeKey: 'doctors', pageTitle: 'Doctor Details' });
const doctorId = new URLSearchParams(location.search).get('id');

if (user && doctorId) {
  loadDoctorDetails();
} else if (user) {
  document.getElementById('doctor-header').innerHTML = `<div class="empty-state">No doctor specified.</div>`;
}

async function loadDoctorDetails() {
  try {
    const [doctorRes, dashboardRes] = await Promise.all([
      Api.get(`/doctors/${doctorId}`),
      Api.get(`/doctors/${doctorId}/dashboard`),
    ]);
    renderHeader(doctorRes.data);
    renderDashboard(dashboardRes.data);
  } catch (err) {
    document.getElementById('doctor-header').innerHTML = `<div class="empty-state">Unable to load doctor details.</div>`;
    showApiError(err, 'Unable to load doctor details.');
  }
}

function renderHeader(doctor) {
  document.getElementById('doctor-header').innerHTML = `
    <div class="patient-avatar">${initials(`${doctor.firstName} ${doctor.lastName}`)}</div>
    <div>
      <h1 style="margin-bottom:2px;">Dr. ${escapeHtml(doctor.firstName)} ${escapeHtml(doctor.lastName)}</h1>
      <div class="text-muted text-sm">${doctor.doctorCode} &middot; ${escapeHtml(doctor.specialization)} &middot; ${doctor.department ? escapeHtml(doctor.department.name) : 'No department'}</div>
    </div>
  `;
}

function renderDashboard(data) {
  document.getElementById('doctor-stats').innerHTML = `
    <div class="card stat-card"><div><div class="stat-value">${data.todayAppointments.length}</div><div class="stat-label">Today's Appointments</div></div><div class="stat-icon blue">${icon('calendar', { size: 20 })}</div></div>
    <div class="card stat-card"><div><div class="stat-value">${data.upcomingAppointments.length}</div><div class="stat-label">Upcoming Appointments</div></div><div class="stat-icon cyan">${icon('clock', { size: 20 })}</div></div>
    <div class="card stat-card"><div><div class="stat-value">${data.assignedPatientsCount}</div><div class="stat-label">Assigned Patients</div></div><div class="stat-icon green">${icon('patient', { size: 20 })}</div></div>
    <div class="card stat-card"><div><div class="stat-value">${data.pendingLabResults.length}</div><div class="stat-label">Pending Lab Results</div></div><div class="stat-icon orange">${icon('flask', { size: 20 })}</div></div>
  `;

  document.getElementById('today-appointments').innerHTML = listOrEmpty(data.todayAppointments, (a) => `
    <div class="record-item">
      <strong>${a.appointmentTime}</strong> - ${escapeHtml(a.patient.firstName)} ${escapeHtml(a.patient.lastName)} ${statusBadge(a.status)}
      <div class="text-sm text-muted">${a.reason || 'No reason specified'}</div>
    </div>
  `, 'No appointments scheduled for today.');

  document.getElementById('upcoming-appointments').innerHTML = listOrEmpty(data.upcomingAppointments, (a) => `
    <div class="record-item">
      <strong>${formatDate(a.appointmentDate)} ${a.appointmentTime}</strong> - ${escapeHtml(a.patient.firstName)} ${escapeHtml(a.patient.lastName)}
    </div>
  `, 'No upcoming appointments.');

  document.getElementById('pending-labs').innerHTML = listOrEmpty(data.pendingLabResults, (l) => `
    <div class="record-item">
      <strong>${l.laboratoryTest.name}</strong> ${statusBadge(l.status)}
      <div class="text-sm text-muted">${escapeHtml(l.patient.firstName)} ${escapeHtml(l.patient.lastName)}</div>
    </div>
  `, 'No pending lab results.');

  document.getElementById('recent-records').innerHTML = listOrEmpty(data.recentRecords, (r) => `
    <div class="record-item">
      <strong>${escapeHtml(r.diagnosis)}</strong>
      <div class="text-sm text-muted">${escapeHtml(r.patient.firstName)} ${escapeHtml(r.patient.lastName)} &middot; ${formatDate(r.recordDate)}</div>
    </div>
  `, 'No recent medical records.');
}

function listOrEmpty(items, renderer, emptyMessage) {
  if (!items || items.length === 0) return `<div class="empty-state text-sm">${emptyMessage}</div>`;
  return items.map(renderer).join('');
}
