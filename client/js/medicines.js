const user = initLayout({ activeKey: 'pharmacy', pageTitle: 'Medicines' });
const state = { page: 1, search: '', lowStockOnly: false };
const canWrite = user && user.role === 'PHARMACIST';
let categories = [];

if (user) {
  if (canWrite) {
    document.getElementById('add-med-btn').hidden = false;
    document.getElementById('add-med-btn').addEventListener('click', () => openMedModal());
  }
  document.getElementById('search-input').addEventListener('input', debounce((e) => { state.search = e.target.value.trim(); state.page = 1; load(); }));
  document.getElementById('low-stock-only').addEventListener('change', (e) => { state.lowStockOnly = e.target.checked; state.page = 1; load(); });
  Api.get('/medicines/categories').then((res) => { categories = res.data; }).catch(() => {});
  load();
}

function isExpired(date) {
  return new Date(date) < new Date();
}

async function load() {
  const tbody = document.getElementById('med-tbody');
  tbody.innerHTML = `<tr><td colspan="8"><div class="loading-row"><div class="spinner"></div> Loading medicines...</div></td></tr>`;
  try {
    const res = await Api.get('/medicines', { search: state.search, lowStockOnly: state.lowStockOnly, page: state.page, limit: 10 });
    if (res.data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><div class="icon">${icon('pharmacy', { size: 26 })}</div>No medicines found.</div></td></tr>`;
    } else {
      tbody.innerHTML = res.data.map((m) => {
        const low = m.stockQuantity <= m.minimumStock;
        const expired = isExpired(m.expiryDate);
        return `
        <tr>
          <td class="cell-primary">${escapeHtml(m.name)}</td>
          <td>${m.genericName || '-'}</td>
          <td>${m.category ? escapeHtml(m.category.name) : '-'}</td>
          <td>${m.stockQuantity} ${low ? '<span class="badge badge-danger">LOW</span>' : ''}</td>
          <td>${formatCurrency(m.unitPrice)}</td>
          <td>${formatDate(m.expiryDate)} ${expired ? '<span class="badge badge-danger">EXPIRED</span>' : ''}</td>
          <td>${statusBadge(m.status)}</td>
          <td>
            <div class="row-actions">
              ${canWrite ? `<button class="btn btn-sm btn-secondary" data-edit="${m.id}">Edit</button>` : ''}
              ${canWrite ? `<button class="btn btn-sm btn-outline-danger" data-delete="${m.id}">Delete</button>` : ''}
            </div>
          </td>
        </tr>`;
      }).join('');
      tbody.querySelectorAll('[data-edit]').forEach((btn) => btn.addEventListener('click', () => editMed(btn.dataset.edit)));
      tbody.querySelectorAll('[data-delete]').forEach((btn) => btn.addEventListener('click', () => deleteMed(btn.dataset.delete)));
    }
    renderPagination(document.getElementById('pagination-container'), res.meta, (page) => { state.page = page; load(); });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state">Unable to load medicines.</div></td></tr>`;
    showApiError(err, 'Unable to load medicines.');
  }
}

async function editMed(id) {
  try {
    const res = await Api.get(`/medicines/${id}`);
    openMedModal(res.data);
  } catch (err) {
    showApiError(err, 'Unable to load medicine.');
  }
}

async function deleteMed(id) {
  const confirmed = await confirmDialog({ message: 'Delete this medicine from inventory? This action cannot be undone.' });
  if (!confirmed) return;
  try {
    await Api.delete(`/medicines/${id}`);
    showToast('Medicine deleted successfully.', 'success');
    load();
  } catch (err) {
    showApiError(err, 'Unable to delete medicine.');
  }
}

function openMedModal(med) {
  const isEdit = Boolean(med);
  const catOptions = categories.map((c) => `<option value="${c.id}" ${med?.categoryId === c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('');

  const overlay = openModal({
    title: isEdit ? 'Edit Medicine' : 'Add Medicine',
    size: 'modal-lg',
    bodyHtml: `
      <form id="med-form" novalidate>
        <div class="form-row">
          <div class="form-group"><label>Name <span class="required">*</span></label><input type="text" name="name" value="${escapeHtml(med?.name || '')}" required /></div>
          <div class="form-group"><label>Generic Name</label><input type="text" name="genericName" value="${escapeHtml(med?.genericName || '')}" /></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Category</label><select name="categoryId"><option value="">None</option>${catOptions}</select></div>
          <div class="form-group"><label>Manufacturer</label><input type="text" name="manufacturer" value="${escapeHtml(med?.manufacturer || '')}" /></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Unit Price <span class="required">*</span></label><input type="number" name="unitPrice" step="0.01" min="0" value="${med?.unitPrice || ''}" required /></div>
          <div class="form-group"><label>Expiry Date <span class="required">*</span></label><input type="date" name="expiryDate" value="${med?.expiryDate ? med.expiryDate.slice(0, 10) : ''}" required /></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Stock Quantity <span class="required">*</span></label><input type="number" name="stockQuantity" min="0" value="${med?.stockQuantity ?? 0}" required /></div>
          <div class="form-group"><label>Minimum Stock</label><input type="number" name="minimumStock" min="0" value="${med?.minimumStock ?? 10}" /></div>
        </div>
        <div class="form-group"><label>Description</label><textarea name="description">${escapeHtml(med?.description || '')}</textarea></div>
        ${isEdit ? `<div class="form-group"><label>Status</label><select name="status"><option value="ACTIVE" ${med.status === 'ACTIVE' ? 'selected' : ''}>Active</option><option value="INACTIVE" ${med.status === 'INACTIVE' ? 'selected' : ''}>Inactive</option><option value="DISCONTINUED" ${med.status === 'DISCONTINUED' ? 'selected' : ''}>Discontinued</option></select></div>` : ''}
      </form>
    `,
    footerHtml: `<button class="btn btn-secondary" id="cancel-btn">Cancel</button><button class="btn btn-primary" id="save-btn">${isEdit ? 'Save Changes' : 'Add Medicine'}</button>`,
  });

  overlay.querySelector('#cancel-btn').addEventListener('click', closeModal);
  overlay.querySelector('#save-btn').addEventListener('click', async () => {
    const form = document.getElementById('med-form');
    if (!form.reportValidity()) return;
    const payload = Object.fromEntries(new FormData(form).entries());
    if (payload.categoryId === '') delete payload.categoryId;
    const saveBtn = overlay.querySelector('#save-btn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
    try {
      if (isEdit) await Api.put(`/medicines/${med.id}`, payload);
      else await Api.post('/medicines', payload);
      showToast(isEdit ? 'Medicine updated successfully.' : 'Medicine added successfully.', 'success');
      closeModal();
      load();
    } catch (err) {
      showApiError(err, 'Unable to save medicine.');
      saveBtn.disabled = false;
      saveBtn.textContent = isEdit ? 'Save Changes' : 'Add Medicine';
    }
  });
}
