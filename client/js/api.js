/**
 * Thin fetch wrapper: attaches the JWT, normalizes JSON responses,
 * and redirects to login on 401 so no page has to repeat this logic.
 */
const Api = (() => {
  function getToken() {
    return localStorage.getItem(MEDICORE_CONFIG.TOKEN_KEY);
  }

  function buildUrl(path, params) {
    const url = new URL(MEDICORE_CONFIG.API_BASE_URL + path);
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          url.searchParams.set(key, value);
        }
      });
    }
    return url.toString();
  }

  async function request(method, path, { body, params } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    let response;
    try {
      response = await fetch(buildUrl(path, params), {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch (err) {
      throw new Error('Unable to reach the server. Please check your connection and try again.');
    }

    let payload = null;
    const text = await response.text();
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch (err) {
        payload = null;
      }
    }

    if (response.status === 401) {
      localStorage.removeItem(MEDICORE_CONFIG.TOKEN_KEY);
      localStorage.removeItem(MEDICORE_CONFIG.USER_KEY);
      if (!location.pathname.endsWith('login.html')) {
        location.href = 'login.html';
      }
    }

    if (!response.ok) {
      const message = (payload && payload.message) || 'Something went wrong. Please try again.';
      const error = new Error(message);
      error.statusCode = response.status;
      throw error;
    }

    return payload;
  }

  return {
    get: (path, params) => request('GET', path, { params }),
    post: (path, body) => request('POST', path, { body }),
    put: (path, body) => request('PUT', path, { body }),
    patch: (path, body) => request('PATCH', path, { body }),
    delete: (path) => request('DELETE', path),
  };
})();
