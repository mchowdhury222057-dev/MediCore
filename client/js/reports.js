const user = initLayout({ activeKey: 'reports', pageTitle: 'Reports' });
const state = { range: 'month', startDate: '', endDate: '' };

if (user) {
  document.getElementById('range-filter').addEventListener('change', (e) => {
    state.range = e.target.value;
    const isCustom = state.range === 'custom';
    document.getElementById('start-date').hidden = !isCustom;
    document.getElementById('end-date').hidden = !isCustom;
    if (!isCustom) loadAll();
  });
  document.getElementById('start-date').addEventListener('change', (e) => { state.startDate = e.target.value; if (state.endDate) loadAll(); });
  document.getElementById('end-date').addEventListener('change', (e) => { state.endDate = e.target.value; if (state.startDate) loadAll(); });
  loadAll();
}

function rangeParams() {
  if (state.range === 'custom') return { startDate: state.startDate, endDate: state.endDate };
  return { range: state.range };
}

async function loadAll() {
  loadPatients();
  loadAppointments();
  loadRevenue();
  loadBeds();
  loadPharmacy();
  loadLab();
}

async function loadPatients() {
  const el = document.getElementById('patients-report');
  el.innerHTML = `<div class="loading-row"><div class="spinner"></div></div>`;
  try {
    const res = await Api.get('/reports/patients', rangeParams());
    const genderRows = Object.entries(res.data.byGender).map(([g, c]) => `<div class="flex justify-between text-sm"><span>${g}</span><span>${c}</span></div>`).join('') || '<div class="text-sm text-muted">No data.</div>';
    el.innerHTML = `<div class="stat-value" style="font-size:28px;">${res.data.total}</div><div class="text-sm text-muted" style="margin-bottom:10px;">New registrations</div>${genderRows}`;
  } catch (err) { el.innerHTML = `<div class="empty-state text-sm">Unable to load.</div>`; }
}

async function loadAppointments() {
  const el = document.getElementById('appointments-report');
  el.innerHTML = `<div class="loading-row"><div class="spinner"></div></div>`;
  try {
    const res = await Api.get('/reports/appointments', rangeParams());
    const rows = res.data.byStatus.map((s) => `<div class="flex justify-between text-sm"><span>${s.status.replace('_', ' ')}</span><span>${s.count}</span></div>`).join('') || '<div class="text-sm text-muted">No data.</div>';
    el.innerHTML = `<div class="stat-value" style="font-size:28px;">${res.data.total}</div><div class="text-sm text-muted" style="margin-bottom:10px;">Total appointments</div>${rows}`;
  } catch (err) { el.innerHTML = `<div class="empty-state text-sm">Unable to load.</div>`; }
}

async function loadRevenue() {
  const el = document.getElementById('revenue-report');
  el.innerHTML = `<div class="loading-row"><div class="spinner"></div></div>`;
  try {
    const res = await Api.get('/reports/revenue', rangeParams());
    const rows = Object.entries(res.data.byMethod).map(([m, amt]) => `<div class="flex justify-between text-sm"><span>${m.replace('_', ' ')}</span><span>${formatCurrency(amt)}</span></div>`).join('') || '<div class="text-sm text-muted">No data.</div>';
    el.innerHTML = `<div class="stat-value" style="font-size:28px;">${formatCurrency(res.data.total)}</div><div class="text-sm text-muted" style="margin-bottom:10px;">${res.data.count} payment(s)</div>${rows}`;
  } catch (err) { el.innerHTML = `<div class="empty-state text-sm">Unable to load.</div>`; }
}

async function loadBeds() {
  const el = document.getElementById('bed-report');
  el.innerHTML = `<div class="loading-row"><div class="spinner"></div></div>`;
  try {
    const res = await Api.get('/reports/bed-occupancy');
    const wardRows = Object.entries(res.data.byWard).map(([name, s]) => `
      <div class="flex justify-between text-sm" style="margin-bottom:4px;"><span>${name}</span><span>${s.occupied}/${s.total} occupied</span></div>
    `).join('') || '<div class="text-sm text-muted">No data.</div>';
    el.innerHTML = `<div class="stat-value" style="font-size:28px;">${res.data.occupied}/${res.data.totalBeds}</div><div class="text-sm text-muted" style="margin-bottom:10px;">Beds occupied</div>${wardRows}`;
  } catch (err) { el.innerHTML = `<div class="empty-state text-sm">Unable to load.</div>`; }
}

async function loadPharmacy() {
  const el = document.getElementById('pharmacy-report');
  el.innerHTML = `<div class="loading-row"><div class="spinner"></div></div>`;
  try {
    const res = await Api.get('/reports/pharmacy');
    el.innerHTML = `
      <div class="flex justify-between text-sm"><span>Total Medicines</span><span>${res.data.totalMedicines}</span></div>
      <div class="flex justify-between text-sm"><span>Low Stock</span><span>${res.data.lowStockCount}</span></div>
      <div class="flex justify-between text-sm"><span>Expired</span><span>${res.data.expiredCount}</span></div>
      <div class="flex justify-between text-sm"><span>Total Stock Value</span><span>${formatCurrency(res.data.totalStockValue)}</span></div>
    `;
  } catch (err) { el.innerHTML = `<div class="empty-state text-sm">Unable to load.</div>`; }
}

async function loadLab() {
  const el = document.getElementById('lab-report');
  el.innerHTML = `<div class="loading-row"><div class="spinner"></div></div>`;
  try {
    const res = await Api.get('/reports/laboratory', rangeParams());
    const rows = res.data.byStatus.map((s) => `<div class="flex justify-between text-sm"><span>${s.status.replace('_', ' ')}</span><span>${s.count}</span></div>`).join('') || '<div class="text-sm text-muted">No data.</div>';
    el.innerHTML = `<div class="stat-value" style="font-size:28px;">${res.data.total}</div><div class="text-sm text-muted" style="margin-bottom:10px;">Total tests</div>${rows}`;
  } catch (err) { el.innerHTML = `<div class="empty-state text-sm">Unable to load.</div>`; }
}
