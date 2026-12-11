const user = initLayout({ activeKey: 'settings', pageTitle: 'Settings' });

if (user && user.role === 'SUPER_ADMIN') {
  document.getElementById('admin-settings').hidden = false;
}
