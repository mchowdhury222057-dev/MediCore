const user = initLayout({ activeKey: 'dashboard', pageTitle: 'My Profile' });

if (user) {
  loadProfile();
  document.getElementById('password-form').addEventListener('submit', handlePasswordChange);
}

async function loadProfile() {
  const container = document.getElementById('profile-info');
  try {
    const res = await Api.get('/auth/me');
    const me = res.data;
    container.innerHTML = `
      <div class="info-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
        <div><div class="text-sm text-muted">Full Name</div><div>${escapeHtml(me.name)}</div></div>
        <div><div class="text-sm text-muted">Email</div><div>${escapeHtml(me.email)}</div></div>
        <div><div class="text-sm text-muted">Role</div><div>${roleLabel(me.role)}</div></div>
        <div><div class="text-sm text-muted">Phone</div><div>${me.phone || '-'}</div></div>
        <div><div class="text-sm text-muted">Status</div><div>${statusBadge(me.status)}</div></div>
        <div><div class="text-sm text-muted">Member Since</div><div>${formatDate(me.createdAt)}</div></div>
        ${me.doctor ? `<div><div class="text-sm text-muted">Doctor Code</div><div>${me.doctor.doctorCode}</div></div>` : ''}
        ${me.nurse ? `<div><div class="text-sm text-muted">Nurse Code</div><div>${me.nurse.nurseCode}</div></div>` : ''}
      </div>
    `;
  } catch (err) {
    container.innerHTML = `<div class="empty-state">Unable to load profile.</div>`;
    showApiError(err, 'Unable to load profile.');
  }
}

async function handlePasswordChange(e) {
  e.preventDefault();
  const form = e.target;
  if (!form.reportValidity()) return;

  const currentPassword = form.currentPassword.value;
  const password = form.password.value;
  const confirmPassword = form.confirmPassword.value;

  if (password !== confirmPassword) {
    showToast('New password and confirmation do not match.', 'error');
    return;
  }

  const btn = document.getElementById('password-save-btn');
  btn.disabled = true;
  btn.textContent = 'Updating...';
  try {
    await Api.post('/auth/change-password', { currentPassword, password });
    showToast('Password updated successfully.', 'success');
    form.reset();
  } catch (err) {
    showApiError(err, 'Unable to update password.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Update Password';
  }
}
