/* ─── Bed map and dashboard helpers ───────────────────────────
 * Pure functions (no DOM access) so they can be unit-tested under Node.
 * Depends on escapeHtml() from components.js.
 */
const BED_STATUS_LABEL = { OCCUPIED: 'Occupied', AVAILABLE: 'Free', MAINTENANCE: 'Maintenance', RESERVED: 'Reserved' };
const BED_STATUS_ORDER = ['OCCUPIED', 'AVAILABLE', 'MAINTENANCE', 'RESERVED'];

function summarizeBeds(wards) {
  const beds = (wards || []).flatMap((w) => (w && w.beds) || []);
  const occupied = beds.filter((b) => b.status === 'OCCUPIED').length;
  const total = beds.length;
  return { occupied, total, percent: total ? Math.round((occupied / total) * 100) : 0 };
}

/** Beds in natural number order ("2" before "10"); returns a new array. */
function sortBeds(beds) {
  return [...(beds || [])].sort((a, b) => String(a.bedNumber).localeCompare(String(b.bedNumber), undefined, { numeric: true }));
}

function bedStatusClass(status) {
  return BED_STATUS_LABEL[status] ? status.toLowerCase() : 'unknown';
}

function renderBedLegend() {
  return `<div class="bedmap-legend">${BED_STATUS_ORDER.map(
    (s) => `<span><span class="bedmap-bed ${bedStatusClass(s)}" aria-hidden="true"></span>${BED_STATUS_LABEL[s]}</span>`
  ).join('')}</div>`;
}

function renderBedMap(wards) {
  if (!wards || wards.length === 0) {
    return `<div class="empty-state"><div class="icon">${icon('bed', { size: 26 })}</div>No wards set up yet.</div>`;
  }
  const rows = wards.map((ward) => {
    const beds = sortBeds(ward.beds);
    const { occupied, total } = summarizeBeds([ward]);
    const bedsHtml = beds.length
      ? beds.map((b) => {
          const label = BED_STATUS_LABEL[b.status] || escapeHtml(b.status);
          return `<span class="bedmap-bed ${bedStatusClass(b.status)}" title="Bed ${escapeHtml(b.bedNumber)}, ${label}"></span>`;
        }).join('')
      : '<span class="bedmap-none">No beds</span>';
    return `
      <div class="bedmap-row">
        <a href="wards.html" class="bedmap-ward" title="${escapeHtml(ward.name)}">${escapeHtml(ward.name)}</a>
        <div class="bedmap-beds" role="img" aria-label="${escapeHtml(ward.name)}: ${occupied} of ${total} beds occupied">${bedsHtml}</div>
        <span class="bedmap-count num">${occupied}/${total}</span>
      </div>`;
  }).join('');
  return `<div class="bedmap">${rows}</div>${renderBedLegend()}`;
}

function greetingFor(date) {
  const h = date.getHours();
  if (h >= 5 && h < 12) return 'Good morning';
  if (h >= 12 && h < 17) return 'Good afternoon';
  return 'Good evening';
}

/** "Good morning, Sarah"; drops the name when it is missing or is the shared system account. */
function greetingLine(date, fullName) {
  const first = String(fullName || '').trim().split(/\s+/)[0];
  return first && first !== 'System' ? `${greetingFor(date)}, ${first}` : greetingFor(date);
}

/** True when a chart series has at least one value above zero. */
function hasChartData(values) {
  return Array.isArray(values) && values.some((v) => Number(v) > 0);
}

function daySummary(stats, beds) {
  const appts = Number((stats && stats.todaysAppointments) || 0);
  const apptText = `${appts} ${appts === 1 ? 'appointment' : 'appointments'} today`;
  if (!beds || !beds.total) return `${apptText}.`;
  return `${apptText} and ${beds.occupied} of ${beds.total} beds in use.`;
}

if (typeof module !== 'undefined') {
  module.exports = { BED_STATUS_LABEL, sortBeds, summarizeBeds, renderBedMap, renderBedLegend, greetingFor, greetingLine, hasChartData, daySummary };
}
