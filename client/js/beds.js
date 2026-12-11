const user = initLayout({ activeKey: 'wards', pageTitle: 'Beds' });
const state = { wardId: '', status: '' };
const canManage = user && (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN' || user.role === 'NURSE');

if (user) {
  Api.get('/wards').then((res) => {
    const filter = document.getElementById('ward-filter');
    res.data.forEach((w) => {
      const opt = document.createElement('option');
      opt.value = w.id;
      opt.textContent = w.name;
      filter.appendChild(opt);
    });
  }).catch(() => {});

  document.getElementById('ward-filter').addEventListener('change', (e) => { state.wardId = e.target.value; load(); });
  document.getElementById('status-filter').addEventListener('change', (e) => { state.status = e.target.value; load(); });
  load();
}

async function load() {
  const tbody = document.getElementById('beds-tbody');
  tbody.innerHTML = `<tr><td colspan="5"><div class="loading-row"><div class="spinner"></div> Loading beds...</div></td></tr>`;
  try {
    const res = await Api.get('/beds', { wardId: state.wardId, status: state.status });
    if (res.data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state"><div class="icon">${icon('bed', { size: 26 })}</div>No beds found.</div></td></tr>`;
      return;
    }
    tbody.innerHTML = res.data.map((b) => `
      <tr>
        <td class="cell-primary">Bed ${escapeHtml(b.bedNumber)}</td>
        <td>${escapeHtml(b.ward.name)}</td>
        <td>${escapeHtml(sentenceCase(b.ward.wardType))}</td>
        <td><span class="bed-state"><span class="bedmap-bed ${b.status.toLowerCase()}" aria-hidden="true"></span>${BED_STATUS_LABEL[b.status] || escapeHtml(sentenceCase(b.status))}</span></td>
        <td>${canManage && b.status !== 'OCCUPIED' ? `<button class="btn btn-sm btn-secondary" data-toggle="${b.id}:${b.status}">${b.status === 'AVAILABLE' ? 'Mark as maintenance' : 'Mark as free'}</button>` : '<span class="text-muted text-sm">-</span>'}</td>
      </tr>
    `).join('');
    tbody.querySelectorAll('[data-toggle]').forEach((btn) => btn.addEventListener('click', () => toggleStatus(btn.dataset.toggle)));
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state">Unable to load beds.</div></td></tr>`;
    showApiError(err, 'Unable to load beds.');
  }
}

async function toggleStatus(value) {
  const [id, current] = value.split(':');
  const newStatus = current === 'AVAILABLE' ? 'MAINTENANCE' : 'AVAILABLE';
  try {
    await Api.patch(`/beds/${id}/status`, { status: newStatus });
    showToast('Bed status updated.', 'success');
    load();
  } catch (err) {
    showApiError(err, 'Unable to update bed status.');
  }
}
