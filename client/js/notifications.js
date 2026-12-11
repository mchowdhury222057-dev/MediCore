const user = initLayout({ activeKey: 'dashboard', pageTitle: 'Notifications' });

const TYPE_ICON = {
  APPOINTMENT: '&#128197;', LAB_RESULT: '&#129514;', STOCK: '&#128137;',
  PAYMENT: '&#128179;', ADMISSION: '&#127973;', GENERAL: '&#128276;',
};

if (user) {
  document.getElementById('mark-all-btn').addEventListener('click', markAllRead);
  load();
}

async function load() {
  const container = document.getElementById('notif-list');
  try {
    const res = await Api.get('/notifications', { limit: 50 });
    if (res.data.length === 0) {
      container.innerHTML = `<div class="empty-state"><div class="icon">&#128276;</div>No notifications yet.</div>`;
      return;
    }
    container.innerHTML = res.data.map((n) => `
      <div class="notif-item ${n.isRead ? '' : 'unread'}" data-id="${n.id}">
        <div class="notif-icon">${TYPE_ICON[n.type] || TYPE_ICON.GENERAL}</div>
        <div style="flex:1;">
          <div class="flex justify-between items-center">
            <strong style="font-size:13px;">${escapeHtml(n.title)}</strong>
            <span class="text-muted text-sm">${formatDateTime(n.createdAt)}</span>
          </div>
          <div class="text-sm text-muted">${escapeHtml(n.message)}</div>
        </div>
        ${!n.isRead ? `<button class="btn btn-sm btn-secondary" data-read="${n.id}">Mark Read</button>` : ''}
      </div>
    `).join('');
    container.querySelectorAll('[data-read]').forEach((btn) => btn.addEventListener('click', (e) => {
      e.stopPropagation();
      markRead(btn.dataset.read);
    }));
  } catch (err) {
    container.innerHTML = `<div class="empty-state">Unable to load notifications.</div>`;
    showApiError(err, 'Unable to load notifications.');
  }
}

async function markRead(id) {
  try {
    await Api.patch(`/notifications/${id}/read`, {});
    load();
  } catch (err) {
    showApiError(err, 'Unable to update notification.');
  }
}

async function markAllRead() {
  try {
    await Api.patch('/notifications/read-all', {});
    showToast('All notifications marked as read.', 'success');
    load();
  } catch (err) {
    showApiError(err, 'Unable to mark notifications as read.');
  }
}
