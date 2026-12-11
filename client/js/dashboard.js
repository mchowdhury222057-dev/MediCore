const user = initLayout({ activeKey: 'dashboard', pageTitle: 'Dashboard' });

if (user) {
  document.getElementById('welcome-heading').textContent = `Welcome back, ${user.name.split(' ')[0]}`;
  loadDashboard();
}

const STAT_DEFS = [
  { key: 'totalPatients', label: 'Total Patients', icon: '&#129658;', color: 'blue' },
  { key: 'todaysAppointments', label: "Today's Appointments", icon: '&#128197;', color: 'cyan' },
  { key: 'admittedPatients', label: 'Admitted Patients', icon: '&#127973;', color: 'orange' },
  { key: 'availableBeds', label: 'Available Beds', icon: '&#128715;', color: 'green' },
  { key: 'doctorsCount', label: 'Doctors', icon: '&#129658;', color: 'blue' },
  { key: 'pendingLabTests', label: 'Pending Lab Tests', icon: '&#129514;', color: 'orange' },
  { key: 'lowStockMedicines', label: 'Low Stock Medicines', icon: '&#128137;', color: 'red' },
  { key: 'todaysRevenue', label: "Today's Revenue", icon: '&#128176;', color: 'green', currency: true },
];

async function loadDashboard() {
  let data;
  try {
    const res = await Api.get('/reports/dashboard');
    data = res.data;
  } catch (err) {
    document.getElementById('stat-cards').innerHTML = `<div class="empty-state">Unable to load dashboard data.</div>`;
    showApiError(err, 'Unable to load dashboard data.');
    return;
  }

  renderStats(data.stats);

  try {
    renderCharts(data.charts);
  } catch (err) {
    console.error('Chart rendering failed:', err);
    showToast('Charts could not be rendered, but dashboard stats are up to date.', 'warning');
  }
}

function renderStats(stats) {
  const container = document.getElementById('stat-cards');
  container.innerHTML = STAT_DEFS.map((def) => {
    const value = stats[def.key] ?? 0;
    return `
      <div class="card stat-card">
        <div>
          <div class="stat-value">${def.currency ? formatCurrency(value) : value}</div>
          <div class="stat-label">${def.label}</div>
        </div>
        <div class="stat-icon ${def.color}">${def.icon}</div>
      </div>
    `;
  }).join('');
}

function renderCharts(charts) {
  const monthLabel = (m) => new Date(`${m}-01`).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

  new Chart(document.getElementById('chart-registrations'), {
    type: 'line',
    data: {
      labels: charts.patientRegistrations.map((r) => monthLabel(r.month)),
      datasets: [{ label: 'New Patients', data: charts.patientRegistrations.map((r) => r.count), borderColor: '#2563eb', backgroundColor: 'rgba(37,99,235,0.1)', fill: true, tension: 0.3 }],
    },
    options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } },
  });

  new Chart(document.getElementById('chart-appointments'), {
    type: 'doughnut',
    data: {
      labels: charts.appointmentStatus.map((a) => a.status.replace('_', ' ')),
      datasets: [{ data: charts.appointmentStatus.map((a) => a.count), backgroundColor: ['#2563eb', '#0891b2', '#16a34a', '#dc2626', '#d97706'] }],
    },
    options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } },
  });

  new Chart(document.getElementById('chart-revenue'), {
    type: 'bar',
    data: {
      labels: charts.revenueByMonth.map((r) => monthLabel(r.month)),
      datasets: [{ label: 'Revenue', data: charts.revenueByMonth.map((r) => r.amount), backgroundColor: '#16a34a', borderRadius: 6 }],
    },
    options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } },
  });

  new Chart(document.getElementById('chart-beds'), {
    type: 'doughnut',
    data: {
      labels: charts.bedOccupancy.map((b) => b.status),
      datasets: [{ data: charts.bedOccupancy.map((b) => b.count), backgroundColor: ['#dc2626', '#16a34a', '#d97706', '#0891b2'] }],
    },
    options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } },
  });
}
