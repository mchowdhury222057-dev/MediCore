const user = initLayout({ activeKey: 'patients', pageTitle: 'Patient Details' });

const patientId = new URLSearchParams(location.search).get('id');
let patient = null;
let history = null;
let activeTab = 'overview';

if (user && patientId) {
  loadPatient();
} else if (user) {
  document.getElementById('patient-header').innerHTML = `<div class="empty-state">No patient specified.</div>`;
}

async function loadPatient() {
  try {
    const [patientRes, historyRes] = await Promise.all([
      Api.get(`/patients/${patientId}`),
      Api.get(`/patients/${patientId}/history`),
    ]);
    patient = patientRes.data;
    history = historyRes.data;
    renderHeader();
    document.getElementById('tab-bar').hidden = false;
    document.querySelectorAll('.tab-btn').forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
    renderTab();
  } catch (err) {
    document.getElementById('patient-header').innerHTML = `<div class="empty-state">Unable to load patient details.</div>`;
    showApiError(err, 'Unable to load patient details.');
  }
}

function renderHeader() {
  document.getElementById('patient-header').innerHTML = `
    <div class="patient-avatar">${initials(`${patient.firstName} ${patient.lastName}`)}</div>
    <div>
      <h1 style="margin-bottom:2px;">${escapeHtml(patient.firstName)} ${escapeHtml(patient.lastName)}</h1>
      <div class="text-muted text-sm">${patient.patientCode} &middot; ${calculateAge(patient.dateOfBirth)} years &middot; ${patient.gender}</div>
    </div>
  `;
}

function switchTab(tab) {
  activeTab = tab;
  document.querySelectorAll('.tab-btn').forEach((btn) => btn.classList.toggle('active', btn.dataset.tab === tab));
  renderTab();
}

function renderTab() {
  const container = document.getElementById('tab-content');
  const renderers = {
    overview: renderOverview,
    appointments: () => renderList(history.appointments, renderAppointmentItem, 'No appointments recorded.'),
    records: () => renderList(history.medicalRecords, renderRecordItem, 'No medical records yet.'),
    prescriptions: () => renderList(history.prescriptions, renderPrescriptionItem, 'No prescriptions issued.'),
    labs: () => renderList(history.labResults, renderLabItem, 'No laboratory results yet.'),
    admissions: () => renderList(history.admissions, renderAdmissionItem, 'No admission history.'),
    invoices: () => renderList(history.invoices, renderInvoiceItem, 'No invoices found.'),
  };
  container.innerHTML = renderers[activeTab]();
}

function renderOverview() {
  return `
    <div class="grid two-col">
      <div class="card">
        <h3>Personal Information</h3>
        <div class="info-grid" style="margin-top:12px;">
          <div class="info-item"><div class="info-label">Date of Birth</div><div class="info-value">${formatDate(patient.dateOfBirth)}</div></div>
          <div class="info-item"><div class="info-label">Gender</div><div class="info-value">${patient.gender}</div></div>
          <div class="info-item"><div class="info-label">Blood Group</div><div class="info-value">${(patient.bloodGroup || 'Unknown').replace('_POS', '+').replace('_NEG', '-')}</div></div>
          <div class="info-item"><div class="info-label">Phone</div><div class="info-value">${patient.phone || '-'}</div></div>
          <div class="info-item"><div class="info-label">Email</div><div class="info-value">${patient.email || '-'}</div></div>
          <div class="info-item"><div class="info-label">Address</div><div class="info-value">${patient.address || '-'}</div></div>
        </div>
      </div>
      <div class="card">
        <h3>Emergency Contact</h3>
        <div class="info-grid" style="margin-top:12px;">
          <div class="info-item"><div class="info-label">Name</div><div class="info-value">${patient.emergencyContactName || '-'}</div></div>
          <div class="info-item"><div class="info-label">Phone</div><div class="info-value">${patient.emergencyContactPhone || '-'}</div></div>
        </div>
        <h3 style="margin-top:20px;">Snapshot</h3>
        <div class="info-grid" style="margin-top:12px;">
          <div class="info-item"><div class="info-label">Appointments</div><div class="info-value">${history.appointments.length}</div></div>
          <div class="info-item"><div class="info-label">Admissions</div><div class="info-value">${history.admissions.length}</div></div>
          <div class="info-item"><div class="info-label">Prescriptions</div><div class="info-value">${history.prescriptions.length}</div></div>
          <div class="info-item"><div class="info-label">Invoices</div><div class="info-value">${history.invoices.length}</div></div>
        </div>
      </div>
    </div>
  `;
}

function renderList(items, renderer, emptyMessage) {
  if (!items || items.length === 0) {
    return `<div class="card"><div class="empty-state"><div class="icon">${icon('records', { size: 26 })}</div>${emptyMessage}</div></div>`;
  }
  return `<div class="card">${items.map(renderer).join('')}</div>`;
}

function renderAppointmentItem(a) {
  return `
    <div class="record-item">
      <div class="record-meta">
        <strong>${a.appointmentCode}</strong> ${statusBadge(a.status)}
      </div>
      <div class="text-sm">Dr. ${a.doctor.firstName} ${a.doctor.lastName} (${a.doctor.specialization}) &middot; ${a.department.name}</div>
      <div class="text-sm text-muted">${formatDate(a.appointmentDate)} at ${a.appointmentTime} &middot; ${a.reason || 'No reason specified'}</div>
    </div>
  `;
}

function renderRecordItem(r) {
  return `
    <div class="record-item">
      <div class="record-meta"><strong>${escapeHtml(r.diagnosis)}</strong><span class="text-muted text-sm">${formatDate(r.recordDate)}</span></div>
      <div class="text-sm">Dr. ${r.doctor.firstName} ${r.doctor.lastName}</div>
      ${r.symptoms ? `<div class="text-sm text-muted">Symptoms: ${escapeHtml(r.symptoms)}</div>` : ''}
      ${r.treatment ? `<div class="text-sm text-muted">Treatment: ${escapeHtml(r.treatment)}</div>` : ''}
    </div>
  `;
}

function renderPrescriptionItem(p) {
  const items = p.items.map((i) => `${i.medicine.name} (${i.dosage}, ${i.frequency}, ${i.duration})`).join('<br/>');
  return `
    <div class="record-item">
      <div class="record-meta"><strong>${p.prescriptionCode}</strong> ${statusBadge(p.status)}</div>
      <div class="text-sm">Dr. ${p.doctor.firstName} ${p.doctor.lastName} &middot; ${formatDate(p.prescriptionDate)}</div>
      <div class="text-sm text-muted" style="margin-top:6px;">${items}</div>
    </div>
  `;
}

function renderLabItem(l) {
  return `
    <div class="record-item">
      <div class="record-meta"><strong>${l.laboratoryTest.name}</strong> ${statusBadge(l.status)}</div>
      <div class="text-sm">Requested by Dr. ${l.doctor.firstName} ${l.doctor.lastName}</div>
      ${l.result ? `<div class="text-sm text-muted">Result: ${escapeHtml(l.result)}</div>` : ''}
      ${l.resultDate ? `<div class="text-sm text-muted">Reported: ${formatDate(l.resultDate)}</div>` : ''}
    </div>
  `;
}

function renderAdmissionItem(a) {
  return `
    <div class="record-item">
      <div class="record-meta"><strong>${a.admissionCode}</strong> ${statusBadge(a.status)}</div>
      <div class="text-sm">${a.ward.name}, Bed ${a.bed.bedNumber} &middot; Dr. ${a.doctor.firstName} ${a.doctor.lastName}</div>
      <div class="text-sm text-muted">Admitted ${formatDate(a.admissionDate)}${a.dischargeDate ? ` &middot; Discharged ${formatDate(a.dischargeDate)}` : ''}</div>
    </div>
  `;
}

function renderInvoiceItem(inv) {
  return `
    <div class="record-item">
      <div class="record-meta"><strong>${inv.invoiceNumber}</strong> ${statusBadge(inv.status)}</div>
      <div class="text-sm">Total: ${formatCurrency(inv.total)} &middot; Paid: ${formatCurrency(inv.paidAmount)} &middot; Due: ${formatCurrency(inv.dueAmount)}</div>
      <div class="text-sm text-muted">${formatDate(inv.invoiceDate)}</div>
    </div>
  `;
}
