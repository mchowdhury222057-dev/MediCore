const user = initLayout({ activeKey: 'audit-logs', pageTitle: 'Audit Logs' });
const state = { page: 1, search: '', entity: '' };

if (user) {
  document.getElementById('search-input').addEventListener('input', debounce((e) => { state.search = e.target.value.trim(); state.page = 1; load(); }));
  document.getElementById('entity-filter').addEventListener('change', (e) => { state.entity = e.target.value; state.page = 1; load(); });
  load();
}

async function load() {
  const tbody = document.getElementById('audit-tbody');
  tbody.innerHTML = `<tr><td colspan="5"><div class="loading-row"><div class="spinner"></div> Loading audit logs...</div></td></tr>`;
  try {
    const res = await Api.get('/audit-logs', { search: state.search, entity: state.entity, page: state.page, limit: 20 });
    if (res.data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state"><div class="icon">${icon('audit', { size: 26 })}</div>No audit log entries found.</div></td></tr>`;
    } else {
      tbody.innerHTML = res.data.map((log) => `
        <tr>
          <td class="cell-muted">${formatDateTime(log.createdAt)}</td>
          <td>${log.user ? escapeHtml(log.user.name) : 'System'}</td>
          <td><span class="badge badge-neutral">${log.action}</span></td>
          <td>${log.entity}</td>
          <td class="cell-muted">${escapeHtml(log.description || '-')}</td>
        </tr>
      `).join('');
    }
    renderPagination(document.getElementById('pagination-container'), res.meta, (page) => { state.page = page; load(); });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state">Unable to load audit logs.</div></td></tr>`;
    showApiError(err, 'Unable to load audit logs.');
  }
}
