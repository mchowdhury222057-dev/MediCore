const user = initLayout({ activeKey: 'pharmacy', pageTitle: 'Pharmacy' });
let medicines = [];

if (user) {
  document.getElementById('dispense-btn').addEventListener('click', () => openDispenseModal());
  document.getElementById('restock-btn').addEventListener('click', () => openRestockModal());
  Api.get('/medicines', { limit: 200 }).then((res) => { medicines = res.data; }).catch(() => {});
  loadAll();
}

async function loadAll() {
  await Promise.all([loadLowStock(), loadExpired(), loadTransactions()]);
}

async function loadLowStock() {
  const tbody = document.getElementById('low-stock-tbody');
  try {
    const res = await Api.get('/pharmacy/low-stock');
    document.getElementById('low-stock-count').textContent = res.data.length;
    tbody.innerHTML = res.data.length
      ? res.data.map((m) => `<tr><td class="cell-primary">${escapeHtml(m.name)}</td><td><span class="badge badge-danger">${m.stockQuantity}</span></td><td>${m.minimumStock}</td></tr>`).join('')
      : `<tr><td colspan="3"><div class="empty-state text-sm">No low stock medicines.</div></td></tr>`;
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="3"><div class="empty-state text-sm">Unable to load.</div></td></tr>`;
  }
}

async function loadExpired() {
  const tbody = document.getElementById('expired-tbody');
  try {
    const res = await Api.get('/pharmacy/expired');
    document.getElementById('expired-count').textContent = res.data.length;
    tbody.innerHTML = res.data.length
      ? res.data.map((m) => `<tr><td class="cell-primary">${escapeHtml(m.name)}</td><td>${formatDate(m.expiryDate)}</td><td>${m.stockQuantity}</td></tr>`).join('')
      : `<tr><td colspan="3"><div class="empty-state text-sm">No expired medicines.</div></td></tr>`;
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="3"><div class="empty-state text-sm">Unable to load.</div></td></tr>`;
  }
}

async function loadTransactions() {
  const tbody = document.getElementById('txn-tbody');
  try {
    const res = await Api.get('/pharmacy/transactions', { limit: 10 });
    document.getElementById('txn-count').textContent = res.meta.total;
    tbody.innerHTML = res.data.length
      ? res.data.map((t) => `
          <tr>
            <td class="cell-muted">${formatDateTime(t.createdAt)}</td>
            <td class="cell-primary">${escapeHtml(t.medicine.name)}</td>
            <td><span class="badge ${t.type === 'DISPENSE' ? 'badge-info' : 'badge-success'}">${t.type}</span></td>
            <td>${t.quantity}</td>
            <td>${t.performedBy?.name || '-'}</td>
          </tr>`).join('')
      : `<tr><td colspan="5"><div class="empty-state text-sm">No transactions yet.</div></td></tr>`;
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state text-sm">Unable to load.</div></td></tr>`;
  }
}

function medicineOptions() {
  return medicines.map((m) => `<option value="${m.id}">${escapeHtml(m.name)} (${m.stockQuantity} in stock)</option>`).join('');
}

function openDispenseModal() {
  const overlay = openModal({
    title: 'Dispense Medicine',
    bodyHtml: `
      <form id="dispense-form" novalidate>
        <div class="form-group"><label>Medicine <span class="required">*</span></label><select name="medicineId" required><option value="">Select medicine</option>${medicineOptions()}</select></div>
        <div class="form-group"><label>Quantity <span class="required">*</span></label><input type="number" name="quantity" min="1" required /></div>
        <div class="form-group"><label>Notes</label><input type="text" name="notes" placeholder="e.g. Prescription reference" /></div>
      </form>
    `,
    footerHtml: `<button class="btn btn-secondary" id="cancel-btn">Cancel</button><button class="btn btn-primary" id="save-btn">Dispense</button>`,
  });
  overlay.querySelector('#cancel-btn').addEventListener('click', closeModal);
  overlay.querySelector('#save-btn').addEventListener('click', async () => {
    const form = document.getElementById('dispense-form');
    if (!form.reportValidity()) return;
    const payload = Object.fromEntries(new FormData(form).entries());
    const saveBtn = overlay.querySelector('#save-btn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Dispensing...';
    try {
      await Api.post('/pharmacy/dispense', payload);
      showToast('Medicine dispensed successfully.', 'success');
      closeModal();
      loadAll();
    } catch (err) {
      showApiError(err, 'Unable to dispense medicine.');
      saveBtn.disabled = false;
      saveBtn.textContent = 'Dispense';
    }
  });
}

function openRestockModal() {
  const overlay = openModal({
    title: 'Restock Medicine',
    bodyHtml: `
      <form id="restock-form" novalidate>
        <div class="form-group"><label>Medicine <span class="required">*</span></label><select name="medicineId" required><option value="">Select medicine</option>${medicineOptions()}</select></div>
        <div class="form-group"><label>Quantity <span class="required">*</span></label><input type="number" name="quantity" min="1" required /></div>
        <div class="form-group"><label>Notes</label><input type="text" name="notes" placeholder="e.g. Supplier invoice #" /></div>
      </form>
    `,
    footerHtml: `<button class="btn btn-secondary" id="cancel-btn">Cancel</button><button class="btn btn-primary" id="save-btn">Restock</button>`,
  });
  overlay.querySelector('#cancel-btn').addEventListener('click', closeModal);
  overlay.querySelector('#save-btn').addEventListener('click', async () => {
    const form = document.getElementById('restock-form');
    if (!form.reportValidity()) return;
    const payload = Object.fromEntries(new FormData(form).entries());
    const saveBtn = overlay.querySelector('#save-btn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Restocking...';
    try {
      await Api.post('/pharmacy/restock', payload);
      showToast('Medicine restocked successfully.', 'success');
      closeModal();
      loadAll();
    } catch (err) {
      showApiError(err, 'Unable to restock medicine.');
      saveBtn.disabled = false;
      saveBtn.textContent = 'Restock';
    }
  });
}
