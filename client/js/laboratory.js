const user = initLayout({ activeKey: 'laboratory', pageTitle: 'Laboratory' });
const canManageTests = user && (user.role === 'LAB_TECHNICIAN' || user.role === 'SUPER_ADMIN');
const canRequest = user && user.role === 'DOCTOR';
let patients = [];
let currentDoctor = null;
let tests = [];

if (user) {
  if (canManageTests) {
    document.getElementById('add-test-btn').hidden = false;
    document.getElementById('add-test-btn').addEventListener('click', () => openTestModal());
  }
  if (canRequest) {
    document.getElementById('request-test-btn').hidden = false;
    document.getElementById('request-test-btn').addEventListener('click', () => openRequestModal());
    Api.get('/patients', { limit: 200 }).then((res) => { patients = res.data; }).catch(() => {});
    Api.get('/doctors', { search: user.email }).then((res) => {
      currentDoctor = res.data.find((d) => d.email === user.email) || res.data[0];
    }).catch(() => {});
  }
  loadTests();
}

async function loadTests() {
  const tbody = document.getElementById('tests-tbody');
  try {
    const res = await Api.get('/laboratory/tests');
    tests = res.data;
    if (tests.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><div class="icon">${icon('lab', { size: 26 })}</div>No laboratory tests found.</div></td></tr>`;
      return;
    }
    tbody.innerHTML = tests.map((t) => `
      <tr>
        <td class="cell-primary">${t.testCode}</td>
        <td>${escapeHtml(t.name)}</td>
        <td>${formatCurrency(t.price)}</td>
        <td class="cell-muted">${t.normalRange || '-'}</td>
        <td>${statusBadge(t.status)}</td>
        <td>
          <div class="row-actions">
            ${canManageTests ? `<button class="btn btn-sm btn-secondary" data-edit="${t.id}">Edit</button>` : ''}
            ${canManageTests ? `<button class="btn btn-sm btn-outline-danger" data-delete="${t.id}">Delete</button>` : ''}
          </div>
        </td>
      </tr>
    `).join('');
    tbody.querySelectorAll('[data-edit]').forEach((btn) => btn.addEventListener('click', () => openTestModal(tests.find((t) => t.id === btn.dataset.edit))));
    tbody.querySelectorAll('[data-delete]').forEach((btn) => btn.addEventListener('click', () => deleteTest(btn.dataset.delete)));
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state">Unable to load tests.</div></td></tr>`;
    showApiError(err, 'Unable to load tests.');
  }
}

async function deleteTest(id) {
  const confirmed = await confirmDialog({ message: 'Delete this laboratory test from the catalog?' });
  if (!confirmed) return;
  try {
    await Api.delete(`/laboratory/tests/${id}`);
    showToast('Test deleted successfully.', 'success');
    loadTests();
  } catch (err) {
    showApiError(err, 'Unable to delete test.');
  }
}

function openTestModal(test) {
  const isEdit = Boolean(test);
  const overlay = openModal({
    title: isEdit ? 'Edit Laboratory Test' : 'Add Laboratory Test',
    bodyHtml: `
      <form id="test-form" novalidate>
        <div class="form-group"><label>Name <span class="required">*</span></label><input type="text" name="name" value="${escapeHtml(test?.name || '')}" required /></div>
        <div class="form-group"><label>Price <span class="required">*</span></label><input type="number" name="price" step="0.01" min="0" value="${test?.price || ''}" required /></div>
        <div class="form-group"><label>Normal Range</label><input type="text" name="normalRange" value="${escapeHtml(test?.normalRange || '')}" /></div>
        <div class="form-group"><label>Description</label><textarea name="description">${escapeHtml(test?.description || '')}</textarea></div>
        ${isEdit ? `<div class="form-group"><label>Status</label><select name="status"><option value="ACTIVE" ${test.status === 'ACTIVE' ? 'selected' : ''}>Active</option><option value="INACTIVE" ${test.status === 'INACTIVE' ? 'selected' : ''}>Inactive</option></select></div>` : ''}
      </form>
    `,
    footerHtml: `<button class="btn btn-secondary" id="cancel-btn">Cancel</button><button class="btn btn-primary" id="save-btn">${isEdit ? 'Save Changes' : 'Add Test'}</button>`,
  });
  overlay.querySelector('#cancel-btn').addEventListener('click', closeModal);
  overlay.querySelector('#save-btn').addEventListener('click', async () => {
    const form = document.getElementById('test-form');
    if (!form.reportValidity()) return;
    const payload = Object.fromEntries(new FormData(form).entries());
    const saveBtn = overlay.querySelector('#save-btn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
    try {
      if (isEdit) await Api.put(`/laboratory/tests/${test.id}`, payload);
      else await Api.post('/laboratory/tests', payload);
      showToast(isEdit ? 'Test updated successfully.' : 'Test added successfully.', 'success');
      closeModal();
      loadTests();
    } catch (err) {
      showApiError(err, 'Unable to save test.');
      saveBtn.disabled = false;
      saveBtn.textContent = isEdit ? 'Save Changes' : 'Add Test';
    }
  });
}

function openRequestModal() {
  const patientOptions = patients.map((p) => `<option value="${p.id}">${escapeHtml(p.firstName)} ${escapeHtml(p.lastName)} (${p.patientCode})</option>`).join('');
  const testOptions = tests.filter((t) => t.status === 'ACTIVE').map((t) => `<option value="${t.id}">${escapeHtml(t.name)} - ${formatCurrency(t.price)}</option>`).join('');

  const overlay = openModal({
    title: 'Request Laboratory Test',
    bodyHtml: `
      <form id="request-form" novalidate>
        <div class="form-group"><label>Patient <span class="required">*</span></label><select name="patientId" required><option value="">Select patient</option>${patientOptions}</select></div>
        <div class="form-group"><label>Test <span class="required">*</span></label><select name="laboratoryTestId" required><option value="">Select test</option>${testOptions}</select></div>
      </form>
    `,
    footerHtml: `<button class="btn btn-secondary" id="cancel-btn">Cancel</button><button class="btn btn-primary" id="save-btn">Request Test</button>`,
  });
  overlay.querySelector('#cancel-btn').addEventListener('click', closeModal);
  overlay.querySelector('#save-btn').addEventListener('click', async () => {
    const form = document.getElementById('request-form');
    if (!form.reportValidity()) return;
    if (!currentDoctor) {
      showToast('Unable to determine your doctor profile.', 'error');
      return;
    }
    const payload = Object.fromEntries(new FormData(form).entries());
    payload.doctorId = currentDoctor.id;
    const saveBtn = overlay.querySelector('#save-btn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Requesting...';
    try {
      await Api.post('/laboratory/results', payload);
      showToast('Laboratory test requested successfully.', 'success');
      closeModal();
    } catch (err) {
      showApiError(err, 'Unable to request test.');
      saveBtn.disabled = false;
      saveBtn.textContent = 'Request Test';
    }
  });
}
