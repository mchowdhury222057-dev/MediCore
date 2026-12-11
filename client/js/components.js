/* ─── Sidebar navigation config ───────────────────────────────
 * `roles: null` means visible to everyone; SUPER_ADMIN always sees everything
 * (enforced in Auth.hasRole too — this is just for menu visibility).
 */
const NAV_SECTIONS = [
  {
    label: null,
    items: [{ key: 'dashboard', label: 'Dashboard', icon: '&#128202;', href: 'dashboard.html', roles: null }],
  },
  {
    label: 'Patient Care',
    items: [
      { key: 'patients', label: 'Patients', icon: '&#129658;', href: 'patients.html', roles: ['ADMIN', 'DOCTOR', 'NURSE'] },
      { key: 'appointments', label: 'Appointments', icon: '&#128197;', href: 'appointments.html', roles: ['ADMIN', 'DOCTOR'] },
      { key: 'medical-records', label: 'Medical Records', icon: '&#128203;', href: 'medical-records.html', roles: ['DOCTOR', 'NURSE'] },
      { key: 'admissions', label: 'Admissions', icon: '&#127973;', href: 'admissions.html', roles: ['ADMIN', 'DOCTOR', 'NURSE'] },
    ],
  },
  {
    label: 'Clinical',
    items: [
      { key: 'doctors', label: 'Doctors', icon: '&#129658;', href: 'doctors.html', roles: ['ADMIN', 'DOCTOR'] },
      { key: 'laboratory', label: 'Laboratory', icon: '&#129514;', href: 'laboratory.html', roles: ['DOCTOR', 'LAB_TECHNICIAN'] },
      { key: 'prescriptions', label: 'Prescriptions', icon: '&#128138;', href: 'prescriptions.html', roles: ['DOCTOR', 'PHARMACIST'] },
    ],
  },
  {
    label: 'Operations',
    items: [
      { key: 'pharmacy', label: 'Pharmacy', icon: '&#128137;', href: 'pharmacy.html', roles: ['PHARMACIST'] },
      { key: 'billing', label: 'Billing', icon: '&#128179;', href: 'billing.html', roles: ['ADMIN', 'ACCOUNTANT'] },
      { key: 'reports', label: 'Reports', icon: '&#128200;', href: 'reports.html', roles: ['ADMIN', 'ACCOUNTANT'] },
    ],
  },
  {
    label: 'Administration',
    items: [
      { key: 'users', label: 'Users', icon: '&#128100;', href: 'users.html', roles: [] },
      { key: 'nurses', label: 'Nurses', icon: '&#127991;', href: 'nurses.html', roles: [] },
      { key: 'departments', label: 'Departments', icon: '&#127978;', href: 'departments.html', roles: [] },
      { key: 'wards', label: 'Wards & Beds', icon: '&#128715;', href: 'wards.html', roles: ['ADMIN', 'NURSE'] },
      { key: 'audit-logs', label: 'Audit Logs', icon: '&#128272;', href: 'audit-logs.html', roles: [] },
      { key: 'settings', label: 'Settings', icon: '&#9881;', href: 'settings.html', roles: [] },
    ],
  },
];

function canSeeNavItem(item, user) {
  if (item.roles === null) return true;
  if (user.role === 'SUPER_ADMIN') return true;
  return item.roles.includes(user.role);
}

function initials(name) {
  if (!name) return '?';
  return name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function roleLabel(role) {
  return (role || '')
    .split('_')
    .map((w) => w[0] + w.slice(1).toLowerCase())
    .join(' ');
}

/**
 * Renders the sidebar + topbar shell into #app-sidebar / #app-topbar and
 * wires up mobile toggle, user dropdown, and logout. Call once per page.
 */
function initLayout({ activeKey, pageTitle }) {
  const user = Auth.requireAuth();
  if (!user) return null;

  const sidebarEl = document.getElementById('app-sidebar');
  const topbarEl = document.getElementById('app-topbar');
  if (!sidebarEl || !topbarEl) return user;

  const sectionsHtml = NAV_SECTIONS.map((section) => {
    const items = section.items.filter((item) => canSeeNavItem(item, user));
    if (items.length === 0) return '';
    const itemsHtml = items
      .map(
        (item) => `
        <a class="sidebar-link ${item.key === activeKey ? 'active' : ''}" href="${item.href}">
          <span class="icon">${item.icon}</span><span>${item.label}</span>
        </a>`
      )
      .join('');
    return `${section.label ? `<div class="sidebar-section-label">${section.label}</div>` : ''}${itemsHtml}`;
  }).join('');

  sidebarEl.innerHTML = `
    <aside class="sidebar" id="sidebar">
      <div class="sidebar-brand">
        <span class="logo-mark">&#10010;</span>
        <span>MediCore</span>
      </div>
      <nav class="sidebar-nav">${sectionsHtml}</nav>
      <div class="sidebar-footer">MediCore HMS v1.0</div>
    </aside>
    <div class="sidebar-backdrop" id="sidebar-backdrop"></div>
  `;

  topbarEl.innerHTML = `
    <header class="topbar">
      <div class="topbar-left">
        <button id="sidebar-toggle" aria-label="Toggle menu">&#9776;</button>
        <div class="topbar-title">${pageTitle || ''}</div>
        <div class="topbar-search">
          <span class="icon">&#128269;</span>
          <input type="text" id="global-search" placeholder="Search patients, doctors, appointments..." />
        </div>
      </div>
      <div class="topbar-right">
        <button class="icon-btn" id="notif-btn" aria-label="Notifications">
          &#128276;
          <span class="notif-dot" id="notif-dot" hidden></span>
        </button>
        <div class="user-menu" id="user-menu">
          <div class="avatar">${initials(user.name)}</div>
          <div class="user-meta">
            <span class="name">${user.name}</span>
            <span class="role">${roleLabel(user.role)}</span>
          </div>
          <div class="dropdown-menu" id="user-dropdown" hidden>
            <div class="dropdown-item" onclick="location.href='profile.html'">&#128100; My Profile</div>
            <div class="dropdown-item" onclick="location.href='settings.html'">&#9881; Settings</div>
            <hr />
            <div class="dropdown-item" id="logout-btn">&#8618; Logout</div>
          </div>
        </div>
      </div>
    </header>
  `;

  wireLayoutEvents();
  loadNotificationIndicator();
  wireGlobalSearch();
  return user;
}

function wireLayoutEvents() {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  const toggleBtn = document.getElementById('sidebar-toggle');
  toggleBtn?.addEventListener('click', () => {
    sidebar.classList.toggle('open');
    backdrop.classList.toggle('open');
  });
  backdrop?.addEventListener('click', () => {
    sidebar.classList.remove('open');
    backdrop.classList.remove('open');
  });

  const userMenu = document.getElementById('user-menu');
  const dropdown = document.getElementById('user-dropdown');
  userMenu?.addEventListener('click', (e) => {
    e.stopPropagation();
    dropdown.hidden = !dropdown.hidden;
  });
  document.addEventListener('click', () => {
    if (dropdown) dropdown.hidden = true;
  });

  document.getElementById('logout-btn')?.addEventListener('click', () => Auth.logout());
  document.getElementById('notif-btn')?.addEventListener('click', () => (location.href = 'notifications.html'));
}

async function loadNotificationIndicator() {
  try {
    const res = await Api.get('/notifications', { limit: 1, isRead: 'false' });
    const dot = document.getElementById('notif-dot');
    if (dot) dot.hidden = !(res.meta && res.meta.unreadCount > 0);
  } catch (err) {
    // silent — indicator is a non-critical enhancement
  }
}

function wireGlobalSearch() {
  const input = document.getElementById('global-search');
  if (!input) return;
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && input.value.trim()) {
      location.href = `patients.html?search=${encodeURIComponent(input.value.trim())}`;
    }
  });
}

/* ─── Toasts ───────────────────────────────────────────────── */

function ensureToastContainer() {
  let el = document.getElementById('toast-container');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast-container';
    document.body.appendChild(el);
  }
  return el;
}

function showToast(message, type = 'default') {
  const container = ensureToastContainer();
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.2s ease';
    setTimeout(() => toast.remove(), 200);
  }, 3500);
}

function showApiError(err, fallback) {
  showToast(err?.message || fallback || 'Something went wrong. Please try again.', 'error');
}

/* ─── Modal helpers ────────────────────────────────────────── */

function openModal({ title, bodyHtml, footerHtml, size = '' }) {
  closeModal();
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'active-modal-overlay';
  overlay.innerHTML = `
    <div class="modal-box ${size}">
      <div class="modal-header">
        <h3>${title}</h3>
        <button class="modal-close" aria-label="Close">&times;</button>
      </div>
      <div class="modal-body">${bodyHtml}</div>
      ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
    </div>
  `;
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal();
  });
  overlay.querySelector('.modal-close').addEventListener('click', closeModal);
  document.body.appendChild(overlay);
  return overlay;
}

function closeModal() {
  document.getElementById('active-modal-overlay')?.remove();
}

function confirmDialog({ title = 'Are you sure?', message, confirmLabel = 'Delete', danger = true }) {
  return new Promise((resolve) => {
    const overlay = openModal({
      title,
      size: 'modal-sm',
      bodyHtml: `
        <div class="confirm-modal-icon">${danger ? '&#9888;' : '&#10003;'}</div>
        <p>${message}</p>
      `,
      footerHtml: `
        <button class="btn btn-secondary" id="confirm-cancel-btn">Cancel</button>
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="confirm-ok-btn">${confirmLabel}</button>
      `,
    });
    overlay.querySelector('#confirm-cancel-btn').addEventListener('click', () => {
      closeModal();
      resolve(false);
    });
    overlay.querySelector('#confirm-ok-btn').addEventListener('click', () => {
      closeModal();
      resolve(true);
    });
  });
}

/* ─── Formatters ───────────────────────────────────────────── */

function formatDate(value) {
  if (!value) return '-';
  return new Date(value).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatDateTime(value) {
  if (!value) return '-';
  return new Date(value).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatCurrency(value) {
  const n = Number(value || 0);
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function calculateAge(dob) {
  if (!dob) return '-';
  const diff = Date.now() - new Date(dob).getTime();
  return Math.abs(new Date(diff).getUTCFullYear() - 1970);
}

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const STATUS_BADGE_MAP = {
  ACTIVE: 'success', INACTIVE: 'muted', SUSPENDED: 'danger',
  SCHEDULED: 'info', CONFIRMED: 'neutral', COMPLETED: 'success', CANCELLED: 'danger', NO_SHOW: 'warning',
  ADMITTED: 'warning', DISCHARGED: 'success', TRANSFERRED: 'info',
  AVAILABLE: 'success', OCCUPIED: 'danger', MAINTENANCE: 'warning', RESERVED: 'info',
  REQUESTED: 'info', IN_PROGRESS: 'warning',
  PENDING: 'warning', PARTIAL: 'info', PAID: 'success',
};

function statusBadge(status) {
  const cls = STATUS_BADGE_MAP[status] || 'neutral';
  return `<span class="badge badge-${cls}">${(status || '').replace(/_/g, ' ')}</span>`;
}

function debounce(fn, delay = 350) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/* ─── Pagination ───────────────────────────────────────────── */

function renderPagination(container, meta, onPageChange) {
  if (!meta || meta.totalPages <= 1) {
    container.innerHTML = meta ? `<div class="pagination"><span>${meta.total} total record(s)</span></div>` : '';
    return;
  }
  const { page, totalPages, total } = meta;
  let buttons = '';
  for (let p = 1; p <= totalPages; p += 1) {
    if (p === 1 || p === totalPages || Math.abs(p - page) <= 1) {
      buttons += `<button class="btn btn-sm ${p === page ? 'btn-primary' : 'btn-secondary'}" data-page="${p}">${p}</button>`;
    } else if (buttons.slice(-3) !== '...') {
      buttons += '<span style="padding:0 4px;">...</span>';
    }
  }
  container.innerHTML = `
    <div class="pagination">
      <span>${total} total record(s) &middot; page ${page} of ${totalPages}</span>
      <div class="pagination-buttons">
        <button class="btn btn-sm btn-secondary" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>&laquo;</button>
        ${buttons}
        <button class="btn btn-sm btn-secondary" data-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''}>&raquo;</button>
      </div>
    </div>
  `;
  container.querySelectorAll('button[data-page]').forEach((btn) => {
    btn.addEventListener('click', () => onPageChange(Number(btn.dataset.page)));
  });
}
