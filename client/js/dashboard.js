const user = initLayout({ activeKey: 'dashboard', pageTitle: 'Dashboard' });

const PALETTE = {
  primary: '#1C6B5E',
  primaryFill: 'rgba(28, 107, 94, 0.10)',
  muted: '#5E7077',
  grid: '#E6EEEB',
};

const APPOINTMENT_STATUS_COLOURS = {
  SCHEDULED: '#1F5F8B',
  CONFIRMED: '#1C6B5E',
  COMPLETED: '#8A9A9F',
  CANCELLED: '#A3322A',
  NO_SHOW: '#E8B04B',
};

const SECONDARY_STATS = [
  { key: 'doctorsCount', label: 'Doctors on staff', icon: 'doctor' },
  { key: 'pendingLabTests', label: 'Pending lab tests', icon: 'flask' },
  { key: 'lowStockMedicines', label: 'Low-stock medicines', icon: 'pharmacy', warnWhenAboveZero: true },
];

if (user) {
  document.getElementById('welcome-heading').textContent = greetingLine(new Date(), user.name);
  loadDashboard();
}

function todayLabel() {
  return new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
}

async function loadDashboard() {
  const [dashRes, wardsRes] = await Promise.allSettled([Api.get('/reports/dashboard'), Api.get('/wards')]);

  const wards = wardsRes.status === 'fulfilled' ? wardsRes.value.data : null;
  const beds = wards ? summarizeBeds(wards) : null;

  const bedMapEl = document.getElementById('bed-map');
  if (wards) {
    bedMapEl.innerHTML = renderBedMap(wards);
  } else {
    bedMapEl.innerHTML = `<div class="empty-state">Couldn't load ward data.</div>`;
  }

  if (dashRes.status !== 'fulfilled') {
    document.getElementById('stat-cards').innerHTML = `<div class="empty-state">Couldn't load today's numbers.</div>`;
    document.getElementById('welcome-sub').textContent = todayLabel();
    showApiError(dashRes.reason, "Couldn't load today's numbers.");
    CHART_IDS.forEach((id) => showChartMessage(id, "Couldn't load charts."));
    return;
  }

  const { stats, charts } = dashRes.value.data;
  document.getElementById('welcome-sub').textContent = `${todayLabel()}. ${daySummary(stats, beds)}`;
  renderStats(stats, beds);

  try {
    renderCharts(charts);
  } catch (err) {
    console.error('Chart rendering failed:', err);
    showToast('Charts could not be drawn, but the numbers above are up to date.', 'warning');
  }
}

const CHART_IDS = ['chart-appointments', 'chart-registrations', 'chart-revenue'];

/** Replaces a chart's canvas with a short message so the panel is never blank. */
function showChartMessage(canvasId, message) {
  const wrapper = document.getElementById(canvasId)?.closest('.chart-wrapper');
  if (wrapper) wrapper.innerHTML = `<div class="empty-state">${escapeHtml(message)}</div>`;
}

function statTile(label, value, sub) {
  return `
    <div class="card stat-card stat-tile">
      <div class="stat-label">${label}</div>
      <div class="stat-value num">${value}</div>
      <div class="stat-sub">${sub}</div>
    </div>`;
}

function renderStats(stats, beds) {
  const n = (key) => Number(stats[key] ?? 0);
  const admitted = n('admittedPatients');
  const bedsValue = beds ? `${beds.occupied} / ${beds.total}` : '–';
  const bedsSub = beds ? `${beds.percent}% full` : 'Ward data unavailable';

  document.getElementById('stat-cards').innerHTML = [
    statTile('Patients', n('totalPatients'), `${admitted} currently admitted`),
    statTile("Today's appointments", n('todaysAppointments'), 'Booked for today'),
    statTile('Beds occupied', bedsValue, bedsSub),
    statTile('Revenue today', formatCurrency(stats.todaysRevenue), 'Payments received'),
  ].join('');

  document.getElementById('stat-secondary').innerHTML = SECONDARY_STATS.map((def) => {
    const value = n(def.key);
    const warn = def.warnWhenAboveZero && value > 0;
    return `
      <div class="stat-mini ${warn ? 'warn' : ''}">
        ${icon(def.icon, { size: 18 })}
        <span class="stat-mini-value num">${value}</span>
        <span class="stat-mini-label">${def.label}</span>
      </div>`;
  }).join('');
}

function renderCharts(charts) {
  Chart.defaults.font.family = "'IBM Plex Sans', 'Segoe UI', sans-serif";
  Chart.defaults.font.size = 13;
  Chart.defaults.color = PALETTE.muted;
  Chart.defaults.borderColor = PALETTE.grid;
  Chart.defaults.animation = false;

  const monthLabel = (m) => new Date(`${m}-01`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
  const axes = { y: { beginAtZero: true, ticks: { precision: 0 } }, x: { grid: { display: false } } };

  const counts = (rows, key) => (rows || []).map((r) => r[key]);
  const empty = {
    'chart-registrations': !hasChartData(counts(charts.patientRegistrations, 'count')) && 'No patients registered yet.',
    'chart-appointments': !hasChartData(counts(charts.appointmentStatus, 'count')) && 'No appointments yet.',
    'chart-revenue': !hasChartData(counts(charts.revenueByMonth, 'amount')) && 'No payments recorded yet.',
  };
  Object.entries(empty).forEach(([id, message]) => message && showChartMessage(id, message));

  if (!empty['chart-registrations']) new Chart(document.getElementById('chart-registrations'), {
    type: 'line',
    data: {
      labels: charts.patientRegistrations.map((r) => monthLabel(r.month)),
      datasets: [{
        label: 'New patients',
        data: charts.patientRegistrations.map((r) => r.count),
        borderColor: PALETTE.primary,
        backgroundColor: PALETTE.primaryFill,
        pointBackgroundColor: PALETTE.primary,
        fill: true,
        tension: 0.3,
      }],
    },
    options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: axes },
  });

  if (!empty['chart-appointments']) new Chart(document.getElementById('chart-appointments'), {
    type: 'doughnut',
    data: {
      labels: charts.appointmentStatus.map((a) => sentenceCase(a.status)),
      datasets: [{
        data: charts.appointmentStatus.map((a) => a.count),
        backgroundColor: charts.appointmentStatus.map((a) => APPOINTMENT_STATUS_COLOURS[a.status] || PALETTE.muted),
        borderColor: '#FFFFFF',
        borderWidth: 2,
      }],
    },
    options: {
      maintainAspectRatio: false,
      cutout: '62%',
      plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, boxHeight: 12, padding: 14 } } },
    },
  });

  if (!empty['chart-revenue']) new Chart(document.getElementById('chart-revenue'), {
    type: 'bar',
    data: {
      labels: charts.revenueByMonth.map((r) => monthLabel(r.month)),
      datasets: [{ label: 'Revenue', data: charts.revenueByMonth.map((r) => r.amount), backgroundColor: PALETTE.primary, borderRadius: 4, maxBarThickness: 48 }],
    },
    options: {
      maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => formatCurrency(ctx.parsed.y) } } },
      scales: axes,
    },
  });
}
