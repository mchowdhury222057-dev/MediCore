const user = initLayout({ activeKey: 'billing', pageTitle: 'Billing' });
const state = { page: 1, search: '', status: '' };
const canCreate = user && (user.role === 'ADMIN' || user.role === 'ACCOUNTANT');
let patients = [];

if (user) {
  if (canCreate) {
    document.getElementById('add-invoice-btn').hidden = false;
    document.getElementById('add-invoice-btn').addEventListener('click', () => openInvoiceModal());
  }
  document.getElementById('search-input').addEventListener('input', debounce((e) => { state.search = e.target.value.trim(); state.page = 1; load(); }));
  document.getElementById('status-filter').addEventListener('change', (e) => { state.status = e.target.value; state.page = 1; load(); });
  Api.get('/patients', { limit: 200 }).then((res) => { patients = res.data; }).catch(() => {});
  load();
}

async function load() {
  const tbody = document.getElementById('invoices-tbody');
  tbody.innerHTML = `<tr><td colspan="7"><div class="loading-row"><div class="spinner"></div> Loading invoices...</div></td></tr>`;
  try {
    const res = await Api.get('/invoices', { search: state.search, status: state.status, page: state.page, limit: 10 });
    if (res.data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><div class="icon">${icon('billing', { size: 26 })}</div>No invoices found.</div></td></tr>`;
    } else {
      tbody.innerHTML = res.data.map((inv) => `
        <tr>
          <td class="cell-primary">${inv.invoiceNumber}</td>
          <td>${escapeHtml(inv.patient.firstName)} ${escapeHtml(inv.patient.lastName)}</td>
          <td>${formatCurrency(inv.total)}</td>
          <td>${formatCurrency(inv.paidAmount)}</td>
          <td>${formatCurrency(inv.dueAmount)}</td>
          <td>${statusBadge(inv.status)}</td>
          <td><button class="btn btn-sm btn-secondary" data-view="${inv.id}">View</button></td>
        </tr>
      `).join('');
      tbody.querySelectorAll('[data-view]').forEach((btn) => btn.addEventListener('click', () => viewInvoice(btn.dataset.view)));
    }
    renderPagination(document.getElementById('pagination-container'), res.meta, (page) => { state.page = page; load(); });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state">Unable to load invoices.</div></td></tr>`;
    showApiError(err, 'Unable to load invoices.');
  }
}

async function viewInvoice(id) {
  try {
    const res = await Api.get(`/invoices/${id}`);
    renderInvoiceModal(res.data);
  } catch (err) {
    showApiError(err, 'Unable to load invoice.');
  }
}

function renderInvoiceModal(inv) {
  const canPay = user && (user.role === 'ADMIN' || user.role === 'ACCOUNTANT') && inv.status !== 'PAID' && inv.status !== 'CANCELLED';
  const overlay = openModal({
    title: inv.invoiceNumber,
    size: 'modal-lg',
    bodyHtml: `
      <div class="flex justify-between items-center" style="margin-bottom:14px;">
        <div>
          <div class="text-sm text-muted">Patient</div>
          <div>${escapeHtml(inv.patient.firstName)} ${escapeHtml(inv.patient.lastName)} (${inv.patient.patientCode})</div>
        </div>
        ${statusBadge(inv.status)}
      </div>
      <table class="data-table" style="margin-bottom:14px;">
        <thead><tr><th>Description</th><th>Type</th><th>Qty</th><th>Unit Price</th><th>Total</th></tr></thead>
        <tbody>
          ${inv.items.map((i) => `<tr><td>${escapeHtml(i.description)}</td><td>${i.itemType}</td><td>${i.quantity}</td><td>${formatCurrency(i.unitPrice)}</td><td>${formatCurrency(i.total)}</td></tr>`).join('')}
        </tbody>
      </table>
      <div style="max-width:260px;margin-left:auto;">
        <div class="flex justify-between text-sm"><span>Subtotal</span><span>${formatCurrency(inv.subtotal)}</span></div>
        <div class="flex justify-between text-sm"><span>Discount</span><span>-${formatCurrency(inv.discount)}</span></div>
        <div class="flex justify-between text-sm"><span>Tax</span><span>${formatCurrency(inv.tax)}</span></div>
        <div class="flex justify-between" style="font-weight:700;border-top:1px solid var(--color-border);margin-top:6px;padding-top:6px;"><span>Total</span><span>${formatCurrency(inv.total)}</span></div>
        <div class="flex justify-between text-sm" style="color:var(--color-success);"><span>Paid</span><span>${formatCurrency(inv.paidAmount)}</span></div>
        <div class="flex justify-between text-sm" style="color:var(--color-danger);"><span>Due</span><span>${formatCurrency(inv.dueAmount)}</span></div>
      </div>
      ${inv.payments.length ? `
        <h3 style="margin-top:20px;">Payment History</h3>
        ${inv.payments.map((p) => `<div class="text-sm text-muted">${formatDate(p.paymentDate)} - ${formatCurrency(p.amount)} via ${p.paymentMethod}</div>`).join('')}
      ` : ''}
    `,
    footerHtml: `
      <button class="btn btn-secondary" id="close-btn">Close</button>
      <button class="btn btn-secondary" id="print-btn">Print Invoice</button>
      ${canPay ? `<button class="btn btn-primary" id="pay-btn">Record Payment</button>` : ''}
    `,
  });
  overlay.querySelector('#close-btn').addEventListener('click', closeModal);
  overlay.querySelector('#print-btn').addEventListener('click', () => printInvoice(inv));
  overlay.querySelector('#pay-btn')?.addEventListener('click', () => openPaymentModal(inv));
}

function openPaymentModal(inv) {
  const overlay = openModal({
    title: `Record Payment - ${inv.invoiceNumber}`,
    bodyHtml: `
      <form id="payment-form" novalidate>
        <div class="form-hint" style="margin-bottom:12px;">Amount due: ${formatCurrency(inv.dueAmount)}</div>
        <div class="form-group"><label>Amount <span class="required">*</span></label><input type="number" name="amount" step="0.01" min="0.01" max="${inv.dueAmount}" required /></div>
        <div class="form-group"><label>Payment Method <span class="required">*</span></label>
          <select name="paymentMethod" required>
            <option value="CASH">Cash</option>
            <option value="CARD">Card</option>
            <option value="MOBILE_BANKING">Mobile Banking</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
          </select>
        </div>
        <div class="form-group"><label>Transaction Reference</label><input type="text" name="transactionReference" /></div>
        <div class="form-group"><label>Notes</label><input type="text" name="notes" /></div>
      </form>
    `,
    footerHtml: `<button class="btn btn-secondary" id="cancel-btn">Cancel</button><button class="btn btn-primary" id="save-btn">Record Payment</button>`,
  });
  overlay.querySelector('#cancel-btn').addEventListener('click', closeModal);
  overlay.querySelector('#save-btn').addEventListener('click', async () => {
    const form = document.getElementById('payment-form');
    if (!form.reportValidity()) return;
    const payload = Object.fromEntries(new FormData(form).entries());
    payload.invoiceId = inv.id;
    const saveBtn = overlay.querySelector('#save-btn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Recording...';
    try {
      await Api.post('/payments', payload);
      showToast('Payment recorded successfully.', 'success');
      closeModal();
      load();
    } catch (err) {
      showApiError(err, 'Unable to record payment.');
      saveBtn.disabled = false;
      saveBtn.textContent = 'Record Payment';
    }
  });
}

function printInvoice(inv) {
  const win = window.open('', '_blank', 'width=800,height=900');
  win.document.write(`
    <html><head><title>Invoice ${inv.invoiceNumber}</title>
    <style>
      body { font-family: Arial, sans-serif; padding: 40px; color: #16242B; }
      h1 { color: #1C6B5E; margin-bottom: 0; }
      table { width: 100%; border-collapse: collapse; margin-top: 20px; }
      th, td { border: 1px solid #DCE6E2; padding: 8px 10px; text-align: left; font-size: 13px; }
      th { background: #F7F9F8; }
      .totals { max-width: 280px; margin-left: auto; margin-top: 16px; }
      .totals div { display: flex; justify-content: space-between; font-size: 13px; padding: 3px 0; }
      .totals .grand { font-weight: 700; border-top: 1px solid #16242B; padding-top: 6px; }
    </style>
    </head><body>
      <h1>MediCore Hospital</h1>
      <div>Smarter Hospital Management, Better Patient Care.</div>
      <hr />
      <p><strong>Invoice:</strong> ${inv.invoiceNumber} &nbsp; <strong>Date:</strong> ${formatDate(inv.invoiceDate)}</p>
      <p><strong>Patient:</strong> ${inv.patient.firstName} ${inv.patient.lastName} (${inv.patient.patientCode})</p>
      <table>
        <thead><tr><th>Description</th><th>Type</th><th>Qty</th><th>Unit Price</th><th>Total</th></tr></thead>
        <tbody>${inv.items.map((i) => `<tr><td>${i.description}</td><td>${i.itemType}</td><td>${i.quantity}</td><td>${formatCurrency(i.unitPrice)}</td><td>${formatCurrency(i.total)}</td></tr>`).join('')}</tbody>
      </table>
      <div class="totals">
        <div><span>Subtotal</span><span>${formatCurrency(inv.subtotal)}</span></div>
        <div><span>Discount</span><span>-${formatCurrency(inv.discount)}</span></div>
        <div><span>Tax</span><span>${formatCurrency(inv.tax)}</span></div>
        <div class="grand"><span>Total</span><span>${formatCurrency(inv.total)}</span></div>
        <div><span>Paid</span><span>${formatCurrency(inv.paidAmount)}</span></div>
        <div><span>Due</span><span>${formatCurrency(inv.dueAmount)}</span></div>
        <div><span>Status</span><span>${inv.status}</span></div>
      </div>
    </body></html>
  `);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 300);
}

let rowCounter = 0;

function openInvoiceModal() {
  rowCounter = 0;
  const patientOptions = patients.map((p) => `<option value="${p.id}">${escapeHtml(p.firstName)} ${escapeHtml(p.lastName)} (${p.patientCode})</option>`).join('');

  const overlay = openModal({
    title: 'Create Invoice',
    size: 'modal-lg',
    bodyHtml: `
      <form id="invoice-form" novalidate>
        <div class="form-group"><label>Patient <span class="required">*</span></label><select name="patientId" required><option value="">Select patient</option>${patientOptions}</select></div>
        <label>Invoice Items <span class="required">*</span></label>
        <div class="repeatable-items" id="invoice-items"></div>
        <button type="button" class="btn btn-sm btn-secondary" id="add-item-btn" style="margin-top:10px;">+ Add Item</button>
        <div class="form-row" style="margin-top:16px;">
          <div class="form-group"><label>Discount</label><input type="number" name="discount" step="0.01" min="0" value="0" id="inv-discount" /></div>
          <div class="form-group"><label>Tax</label><input type="number" name="tax" step="0.01" min="0" value="0" id="inv-tax" /></div>
        </div>
        <div id="invoice-total-preview" class="form-hint" style="font-size:13px;"></div>
      </form>
    `,
    footerHtml: `<button class="btn btn-secondary" id="cancel-btn">Cancel</button><button class="btn btn-primary" id="save-btn">Create Invoice</button>`,
  });

  addInvoiceItemRow(overlay);
  overlay.querySelector('#add-item-btn').addEventListener('click', () => addInvoiceItemRow(overlay));
  overlay.querySelector('#invoice-items').addEventListener('input', () => updateTotalPreview(overlay));
  overlay.querySelector('#inv-discount').addEventListener('input', () => updateTotalPreview(overlay));
  overlay.querySelector('#inv-tax').addEventListener('input', () => updateTotalPreview(overlay));
  updateTotalPreview(overlay);

  overlay.querySelector('#cancel-btn').addEventListener('click', closeModal);
  overlay.querySelector('#save-btn').addEventListener('click', async () => {
    const form = document.getElementById('invoice-form');
    if (!form.reportValidity()) return;

    const patientId = form.patientId.value;
    const items = [];
    overlay.querySelectorAll('.repeatable-item').forEach((row) => {
      items.push({
        itemType: row.querySelector('[name=itemType]').value,
        description: row.querySelector('[name=description]').value,
        quantity: Number(row.querySelector('[name=quantity]').value),
        unitPrice: Number(row.querySelector('[name=unitPrice]').value),
      });
    });
    if (items.some((i) => !i.description || i.quantity <= 0 || i.unitPrice < 0)) {
      showToast('Please complete all invoice items correctly.', 'error');
      return;
    }

    const payload = { patientId, items, discount: Number(form.discount.value) || 0, tax: Number(form.tax.value) || 0 };
    const saveBtn = overlay.querySelector('#save-btn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Creating...';
    try {
      await Api.post('/invoices', payload);
      showToast('Invoice created successfully.', 'success');
      closeModal();
      load();
    } catch (err) {
      showApiError(err, 'Unable to create invoice.');
      saveBtn.disabled = false;
      saveBtn.textContent = 'Create Invoice';
    }
  });
}

function addInvoiceItemRow(overlay) {
  rowCounter += 1;
  const row = document.createElement('div');
  row.className = 'repeatable-item';
  row.innerHTML = `
    ${rowCounter > 1 ? `<button type="button" class="btn btn-sm btn-outline-danger remove-item-btn">&times;</button>` : ''}
    <div class="form-row">
      <div class="form-group"><label>Type</label>
        <select name="itemType">
          <option value="CONSULTATION">Consultation</option>
          <option value="MEDICINE">Medicine</option>
          <option value="LAB_TEST">Lab Test</option>
          <option value="BED">Bed Charge</option>
          <option value="OTHER">Other</option>
        </select>
      </div>
      <div class="form-group"><label>Description</label><input type="text" name="description" /></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>Quantity</label><input type="number" name="quantity" min="1" value="1" /></div>
      <div class="form-group"><label>Unit Price</label><input type="number" name="unitPrice" min="0" step="0.01" /></div>
    </div>
  `;
  const removeBtn = row.querySelector('.remove-item-btn');
  if (removeBtn) removeBtn.addEventListener('click', () => { row.remove(); updateTotalPreview(overlay); });
  overlay.querySelector('#invoice-items').appendChild(row);
}

function updateTotalPreview(overlay) {
  let subtotal = 0;
  overlay.querySelectorAll('.repeatable-item').forEach((row) => {
    const qty = Number(row.querySelector('[name=quantity]').value) || 0;
    const price = Number(row.querySelector('[name=unitPrice]').value) || 0;
    subtotal += qty * price;
  });
  const discount = Number(overlay.querySelector('#inv-discount').value) || 0;
  const tax = Number(overlay.querySelector('#inv-tax').value) || 0;
  const total = subtotal - discount + tax;
  overlay.querySelector('#invoice-total-preview').textContent = `Subtotal: ${formatCurrency(subtotal)} · Total: ${formatCurrency(total)}`;
}
