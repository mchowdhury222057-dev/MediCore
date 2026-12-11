hydrateIcons();

if (Auth.isLoggedIn()) {
  location.href = 'dashboard.html';
}

const loginForm = document.getElementById('login-form');
const loginError = document.getElementById('login-error');
const submitBtn = document.getElementById('login-submit');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');

function setFieldError(input, errorEl, show) {
  input.classList.toggle('invalid', show);
  errorEl.classList.toggle('show', show);
}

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
    loginError.textContent = err.message || 'Unable to log in. Please try again.';
    loginError.hidden = false;
    submitBtn.disabled = false;
    submitBtn.textContent = 'Sign In';
  }
});
