const user = initLayout({ activeKey: 'billing', pageTitle: 'Payments' });
const state = { page: 1 };

if (user) load();

async function load() {
  const tbody = document.getElementById('payments-tbody');
  tbody.innerHTML = `<tr><td colspan="6"><div class="loading-row"><div class="spinner"></div> Loading payments...</div></td></tr>`;
  try {
    const res = await Api.get('/payments', { page: state.page, limit: 15 });
    if (res.data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><div class="icon">${icon('money', { size: 26 })}</div>No payments recorded yet.</div></td></tr>`;
    } else {
      tbody.innerHTML = res.data.map((p) => `
        <tr>
          <td class="cell-muted">${formatDateTime(p.paymentDate)}</td>
          <td class="cell-primary">${p.invoice.invoiceNumber}</td>
          <td>${escapeHtml(p.invoice.patient.firstName)} ${escapeHtml(p.invoice.patient.lastName)}</td>
          <td>${formatCurrency(p.amount)}</td>
          <td><span class="badge badge-neutral">${p.paymentMethod.replace('_', ' ')}</span></td>
          <td>${p.receivedBy?.name || '-'}</td>
        </tr>
      `).join('');
    }
    renderPagination(document.getElementById('pagination-container'), res.meta, (page) => { state.page = page; load(); });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state">Unable to load payments.</div></td></tr>`;
    showApiError(err, 'Unable to load payments.');
  }
}
