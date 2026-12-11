const Auth = (() => {
  function getUser() {
    const raw = localStorage.getItem(MEDICORE_CONFIG.USER_KEY);
    return raw ? JSON.parse(raw) : null;
  }

  function isLoggedIn() {
    return Boolean(localStorage.getItem(MEDICORE_CONFIG.TOKEN_KEY));
  }

  async function login(email, password) {
    const res = await Api.post('/auth/login', { email, password });
    localStorage.setItem(MEDICORE_CONFIG.TOKEN_KEY, res.data.token);
    localStorage.setItem(MEDICORE_CONFIG.USER_KEY, JSON.stringify(res.data.user));
    return res.data.user;
  }

  async function logout() {
    try {
      await Api.post('/auth/logout');
    } catch (err) {
      // ignore network errors on logout — clear local session regardless
    }
    localStorage.removeItem(MEDICORE_CONFIG.TOKEN_KEY);
    localStorage.removeItem(MEDICORE_CONFIG.USER_KEY);
    location.href = 'login.html';
  }

  /** Call at the top of every protected page. Redirects to login if not authenticated. */
  function requireAuth() {
    if (!isLoggedIn()) {
      location.href = 'login.html';
      return null;
    }
    return getUser();
  }

  function hasRole(...roles) {
    const user = getUser();
    if (!user) return false;
    return user.role === 'SUPER_ADMIN' || roles.includes(user.role);
  }

  return { getUser, isLoggedIn, login, logout, requireAuth, hasRole };
})();
