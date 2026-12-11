/* ─── Login page ─────────────────────────────────────────────
 * Demo accounts mirror server/prisma/seed.js (a test keeps them in sync).
 */
const DEMO_PASSWORD = 'Demo@123';
const DEMO_ACCOUNTS = [
  { role: 'Super admin', email: 'superadmin@medicore.com' },
  { role: 'Admin', email: 'admin@medicore.com' },
  { role: 'Doctor', email: 'doctor@medicore.com' },
  { role: 'Nurse', email: 'nurse@medicore.com' },
  { role: 'Pharmacist', email: 'pharmacist@medicore.com' },
  { role: 'Lab technician', email: 'lab@medicore.com' },
  { role: 'Accountant', email: 'accountant@medicore.com' },
];

function initLoginPage() {
  if (Auth.isLoggedIn()) {
    location.href = 'dashboard.html';
    return;
  }

  hydrateIcons();

  const loginForm = document.getElementById('login-form');
  const loginError = document.getElementById('login-error');
  const submitBtn = document.getElementById('login-submit');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');

  function setFieldError(input, errorEl, show) {
    input.classList.toggle('invalid', show);
    input.setAttribute('aria-invalid', String(show));
    errorEl.classList.toggle('show', show);
  }

  const demoList = document.getElementById('demo-accounts');
  demoList.innerHTML = DEMO_ACCOUNTS.map((a) => `
    <li>
      <button type="button" class="demo-account" data-email="${escapeHtml(a.email)}">
        <span class="demo-role">${escapeHtml(a.role)}</span>
        <span class="demo-email">${escapeHtml(a.email)}</span>
      </button>
    </li>`).join('');

  demoList.addEventListener('click', (e) => {
    const btn = e.target.closest('.demo-account');
    if (!btn) return;
    emailInput.value = btn.dataset.email;
    passwordInput.value = DEMO_PASSWORD;
    setFieldError(emailInput, document.getElementById('email-error'), false);
    setFieldError(passwordInput, document.getElementById('password-error'), false);
    demoList.querySelectorAll('.demo-account').forEach((b) => b.classList.toggle('selected', b === btn));
    loginError.hidden = true;
    submitBtn.focus();
  });

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.hidden = true;

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    setFieldError(emailInput, document.getElementById('email-error'), !emailValid);
    setFieldError(passwordInput, document.getElementById('password-error'), password.length === 0);
    if (!emailValid || password.length === 0) return;

    submitBtn.disabled = true;
    submitBtn.textContent = 'Signing in...';

    try {
      await Auth.login(email, password);
      location.href = 'dashboard.html';
    } catch (err) {
      loginError.textContent = err.message || 'Unable to sign in. Check your email and password and try again.';
      loginError.hidden = false;
      submitBtn.disabled = false;
      submitBtn.textContent = 'Sign in';
    }
  });
}

if (typeof document !== 'undefined') initLoginPage();

if (typeof module !== 'undefined') module.exports = { DEMO_ACCOUNTS, DEMO_PASSWORD };
