// --- Tabs ---
const tabs = document.querySelectorAll('[data-tab]');
const panes = document.querySelectorAll('.tab-pane');

const switchTab = (tabId) => {
  tabs.forEach((btn) => btn.classList.toggle('active', btn.dataset.tab === tabId));
  panes.forEach((pane) => {
    const isActive = pane.id === tabId;
    pane.hidden = !isActive;
    pane.classList.toggle('active', isActive);
  });
};

tabs.forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));

// --- Selectors Playground ---
const playgroundSection = document.getElementById('tab-playground');
const actions = playgroundSection.querySelectorAll('[data-action]');
const incidentBanner = document.getElementById('incident-banner');
const clearStorageBtn = document.getElementById('clear-storage');
const sessionIndicator = document.getElementById('session-indicator');
const slowToggle = document.getElementById('toggle-slow');
const randomErrorToggle = document.getElementById('toggle-random-error');

const chaosState = {
  slow: false,
  randomError: false
};

// --- Selectors Auth Flow ---
const authForm = document.getElementById('auth-form');
const authEmail = document.getElementById('auth-email');
const authPassword = document.getElementById('auth-password');
const authActions = document.querySelectorAll('[data-auth-action]');
const authTokenLabel = document.getElementById('auth-token');
const authRoleLabel = document.getElementById('auth-role');
const authStorageLabel = document.getElementById('auth-storage');

const TOKEN_KEY = 'devtools-playground-token';
const ROLE_KEY = 'devtools-playground-role';

const setToken = (token, role) => {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(ROLE_KEY, role || 'user');
    document.cookie = `dt-token=${token};path=/;SameSite=Lax`;
  } else {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ROLE_KEY);
    document.cookie = 'dt-token=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/';
  }
  updateSessionIndicator();
  updateAuthMeta();
};

const getToken = () => localStorage.getItem(TOKEN_KEY);
const getRole = () => localStorage.getItem(ROLE_KEY) || 'user';

const updateSessionIndicator = () => {
  const token = getToken();
  if (token) {
    sessionIndicator.textContent = `Token aktywny (${getRole()})`;
    console.log('%c🔑 Token aktywny:', 'color: #4ade80', token);
  } else {
    sessionIndicator.textContent = 'Brak tokena';
  }
};

const updateAuthMeta = () => {
  const token = getToken();
  const role = getRole();
  authTokenLabel.textContent = token || 'brak';
  authRoleLabel.textContent = token ? role : '—';
  authStorageLabel.textContent = token ? 'localStorage + cookie' : '—';
};

const formatBody = (payload) => {
  if (payload === undefined || payload === null) return '∅';
  if (typeof payload === 'string') return payload;
  return JSON.stringify(payload, null, 2);
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const withChaosHeaders = (headers = {}) => ({
  ...headers,
  ...(chaosState.slow ? { 'x-simulate-slow': 'true' } : {}),
  ...(chaosState.randomError ? { 'x-random-error': 'true' } : {})
});

const showResult = ({ endpoint = '—', status = '—', time = '—', body = '—' }) => {
  // DevTools-first: nie renderujemy wyników na UI
  // Wszystkie dane są widoczne tylko w DevTools (Network/Console)
  console.log('%c[DevTools Playground]', 'color: #38bdf8; font-weight: bold', 'Sprawdź zakładkę Network → Fetch/XHR');
};

const showAuthResult = ({ endpoint = '—', status = '—', time = '—', body = '—' }) => {
  // DevTools-first: nie renderujemy wyników na UI
  console.log('%c[Auth Flow]', 'color: #4ade80; font-weight: bold', 'Sprawdź zakładkę Network → Fetch/XHR i Application → Storage');
};

const sendRequest = async ({ method = 'GET', url, body, headers = {}, skipUI = false }) => {
  const start = performance.now();
  
  // Log przed wysłaniem
  console.group(`%c${method} ${url}`, 'color: #38bdf8; font-weight: bold');
  console.log('📤 Request wysłany');
  if (body) console.log('📦 Payload:', body);
  
  const response = await fetch(url, {
    method,
    headers: withChaosHeaders({ 'Content-Type': 'application/json', ...headers }),
    body: body ? JSON.stringify(body) : undefined
  });

  const duration = `${Math.round(performance.now() - start)} ms`;
  let payload;
  try {
    payload = await response.json();
  } catch (error) {
    payload = '(brak JSON)';
  }

  // Log po otrzymaniu odpowiedzi
  const statusColor = response.ok ? '#4ade80' : '#f87171';
  console.log(`%c📥 Status: ${response.status} ${response.statusText}`, `color: ${statusColor}; font-weight: bold`);
  console.log('⏱️ Czas:', duration);
  console.log('📄 Response:', payload);
  console.groupEnd();
  
  if (!response.ok) {
    console.error(`❌ Błąd ${response.status} dla ${method} ${url}:`, payload);
  }

  return { response, payload, duration };
};

const sendAuthRequest = async ({ method = 'GET', url, body, withAuth = true }) => {
  const headers = { 'Content-Type': 'application/json' };
  if (withAuth && getToken()) {
    headers.Authorization = `Bearer ${getToken()}`;
  }
  
  // Log przed wysłaniem
  console.group(`%c🔐 AUTH: ${method} ${url}`, 'color: #4ade80; font-weight: bold');
  console.log('📤 Request wysłany');
  console.log('🔑 Token w nagłówku:', withAuth && getToken() ? 'TAK' : 'NIE');
  if (body) console.log('📦 Payload:', body);
  
  const start = performance.now();
  const response = await fetch(url, { method, headers: withChaosHeaders(headers), body: body ? JSON.stringify(body) : undefined });
  const duration = `${Math.round(performance.now() - start)} ms`;
  let payload;
  try {
    payload = await response.json();
  } catch (error) {
    payload = '(brak JSON)';
  }
  
  // Log po otrzymaniu odpowiedzi
  const statusColor = response.ok ? '#4ade80' : '#f87171';
  console.log(`%c📥 Status: ${response.status} ${response.statusText}`, `color: ${statusColor}; font-weight: bold`);
  console.log('⏱️ Czas:', duration);
  console.log('📄 Response:', payload);
  console.groupEnd();
  
  if (!response.ok) {
    console.error(`❌ Auth error ${response.status}:`, payload);
  }
  
  return { response, payload };
};

const handleAction = async (action) => {
  incidentBanner.hidden = true;

  switch (action) {
    case 'get-users':
      return sendRequest({ method: 'GET', url: '/api/users' });
    case 'post-user':
      return sendRequest({ method: 'POST', url: '/api/users', body: { name: 'Nowy QA', email: `qa+${Date.now()}@example.com`, role: 'user' } });
    case 'put-user':
      return sendRequest({ method: 'PUT', url: '/api/users/1', body: { name: 'Bartek QA', email: 'bartek-updated@example.com', role: 'admin' } });
    case 'put-user-invalid':
      return sendRequest({ method: 'PUT', url: '/api/users/1', body: { name: 'Bez roli' } });
    case 'patch-email':
      return sendRequest({ method: 'PATCH', url: '/api/users/1/email', body: { email: 'alice+patched@example.com' } });
    case 'patch-upsert':
      return sendRequest({ method: 'PATCH', url: '/api/users/999/upsert', body: { name: 'Upsert QA', email: 'upsert@example.com', role: 'user' } });
    case 'delete-user':
      return sendRequest({ method: 'DELETE', url: '/api/users/2' });

    // Statusy HTTP
    case 'err-400':
      return sendRequest({ method: 'GET', url: '/api/errors/bad-request' });
    case 'err-401':
      return sendRequest({ method: 'GET', url: '/api/errors/unauthorized' });
    case 'err-403':
      return sendRequest({ method: 'GET', url: '/api/errors/forbidden' });
    case 'err-404':
      return sendRequest({ method: 'GET', url: '/api/errors/not-found' });
    case 'err-500':
      return sendRequest({ method: 'GET', url: '/api/errors/server' });
    case 'err-503':
      return sendRequest({ method: 'GET', url: '/api/errors/unavailable' });

    // Auth (Playground)
    case 'login-admin': {
      const { payload } = await sendRequest({ method: 'POST', url: '/api/auth/login', body: { login: 'admin', password: 'admin123' } });
      if (payload?.token) setToken(payload.token, payload.role);
      return;
    }
    case 'login-user': {
      const { payload } = await sendRequest({ method: 'POST', url: '/api/auth/login', body: { login: 'user', password: 'user123' } });
      if (payload?.token) setToken(payload.token, payload.role);
      return;
    }
    case 'login-fail':
      setToken(null);
      return sendRequest({ method: 'POST', url: '/api/auth/login', body: { login: 'admin', password: 'zlehaslo' } });
    case 'protected-no-token':
      return sendRequest({ method: 'GET', url: '/api/auth/protected' });
    case 'admin-with-user': {
      if (!getToken()) setToken('token-user', 'user');
      return sendRequest({ method: 'GET', url: '/api/auth/admin', headers: { Authorization: `Bearer ${getToken()}` } });
    }
    case 'admin-with-admin': {
      if (!getToken() || getRole() !== 'admin') setToken('token-admin', 'admin');
      return sendRequest({ method: 'GET', url: '/api/auth/admin', headers: { Authorization: `Bearer ${getToken()}` } });
    }

    // DevTools – kliknąłem i nic
    case 'do-nothing':
      console.warn('⚠️ Przycisk nic nie robi – brak requestu. Sprawdź zakładkę Network – będzie pusta!');
      console.log('💡 To celowy przykład buga: przycisk nie wywołuje żadnego fetch()');
      return;
    case 'network-no-ui':
      console.log('Request został wysłany, ale UI celowo nie renderuje odpowiedzi.');
      return sendRequest({ method: 'GET', url: '/api/devtools/network-ok-no-ui', skipUI: true });
    case 'network-error-ui': {
      await sendRequest({ method: 'GET', url: '/api/devtools/network-error', skipUI: true });
      console.error('❌ Backend zwrócił błąd 500 – sprawdź szczegóły w Network!');
      console.log('💡 To przykład: UI pokazuje tylko "Coś poszło nie tak", ale prawdziwy błąd jest w DevTools');
      return;
    }

    // Stateless
    case 'stateless-no-token':
      setToken(null);
      return sendRequest({ method: 'GET', url: '/api/stateless/needs-token' });
    case 'stateless-with-token': {
      if (!getToken()) setToken('token-user', 'user');
      return sendRequest({
        method: 'GET',
        url: '/api/stateless/needs-token',
        headers: { Authorization: `Bearer ${getToken()}`, 'x-correlation-id': `corr-${Date.now()}` }
      });
    }
    case 'large-payload': {
      const bigArray = Array.from({ length: 40 }, (_, i) => ({ id: i + 1, value: `payload-${i}` }));
      return sendRequest({ method: 'POST', url: '/api/stateless/payload', body: { meta: 'duzy request', items: bigArray } });
    }

    // Console
    case 'console-error':
      console.error('❌ Symulowany console.error do pokazania w DevTools.');
      console.log('💡 Otwórz Console i zobacz czerwony błąd powyżej');
      return;
    case 'console-warn':
      console.warn('⚠️ Symulowany console.warn (ostrzeżenie).');
      console.log('💡 Otwórz Console i zobacz żółte ostrzeżenie powyżej');
      return;
    case 'broken-image': {
      const img = new Image();
      img.src = `/assets/missing-${Date.now()}.png`;
      img.alt = 'broken';
      img.style.display = 'none';
      img.addEventListener('error', () => console.error('❌ Błąd ładowania zasobu (obrazek 404).'));
      document.body.appendChild(img);
      console.log('💡 Sprawdź Network (czerwony request 404) i Console (Resource failed)');
      return;
    }

    // Incident vs Bug
    case 'buggy-data':
      return sendRequest({ method: 'GET', url: '/api/bug/balance' });
    case 'incident': {
      const { response, payload } = await sendRequest({ method: 'GET', url: '/api/incident/outage' });
      incidentBanner.hidden = false;
      showResult({ endpoint: 'GET /api/incident/outage', status: `${response.status} ${response.statusText}`, time: '—', body: payload });
      return;
    }
    default:
      console.warn('Nieznana akcja:', action);
  }
};

actions.forEach((btn) => {
  btn.addEventListener('click', () => handleAction(btn.dataset.action));
});

clearStorageBtn.addEventListener('click', () => {
  localStorage.clear();
  document.cookie.split(';').forEach((cookie) => {
    const eqPos = cookie.indexOf('=');
    const name = eqPos > -1 ? cookie.substr(0, eqPos) : cookie;
    document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/`;
  });
  setToken(null);
  console.log('%c🗑️ Storage wyczyszczony!', 'color: #f87171; font-weight: bold');
  console.log('💡 Sprawdź Application → Local Storage / Cookies – powinny być puste');
});

slowToggle.addEventListener('change', () => {
  chaosState.slow = slowToggle.checked;
  console.log('Simulate slow network:', chaosState.slow);
});

randomErrorToggle.addEventListener('change', () => {
  chaosState.randomError = randomErrorToggle.checked;
  console.warn('Random server error mode:', chaosState.randomError);
});

// --- Auth Flow logic ---
authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = authEmail.value.trim();
  const password = authPassword.value.trim();

  showAuthResult({ endpoint: 'POST /api/auth/login', status: 'wysyłam...', time: '—', body: { email } });
  try {
    const { response, payload } = await sendAuthRequest({ method: 'POST', url: '/api/auth/login', body: { email, password }, withAuth: false });
    if (response.ok && payload?.token) {
      setToken(payload.token, payload.role);
      console.log('Auth flow: login OK', payload);
    } else {
      console.error('Auth flow: login FAIL', payload);
      setToken(null);
    }
  } catch (error) {
    console.error('Auth flow: problem z logowaniem', error);
    showAuthResult({ endpoint: 'POST /api/auth/login', status: 'network error', time: '—', body: error.message });
  }
});

authActions.forEach((btn) => {
  btn.addEventListener('click', async () => {
    const action = btn.dataset.authAction;
    switch (action) {
      case 'profile':
        return sendAuthRequest({ method: 'GET', url: '/api/secure/profile', withAuth: true });
      case 'admin-secure':
        return sendAuthRequest({ method: 'GET', url: '/api/admin/secure', withAuth: true });
      case 'admin-delete':
        return sendAuthRequest({ method: 'DELETE', url: '/api/admin/user/42', withAuth: true });
      case 'logout':
        setToken(null);
        showAuthResult({ endpoint: 'logout', status: 'token cleared', time: '—', body: 'Storage wyczyszczony.' });
        console.log('Auth flow: wylogowano');
        return;
      default:
        console.warn('Nieznana akcja auth', action);
    }
  });
});

// --- Network tab ---
const netButtons = document.querySelectorAll('[data-network]');

const renderNet = ({ endpoint = '—', status = '—', time = '—', body = '—' }) => {
  // DevTools-first: nie renderujemy wyników na UI
  console.log('%c[Network Tab]', 'color: #f59e0b; font-weight: bold', 'Sprawdź zakładkę Network → Timing i Waterfall');
};

netButtons.forEach((btn) => {
  btn.addEventListener('click', async () => {
    const action = btn.dataset.network;
    try {
      switch (action) {
        case 'slow': {
          const { response, payload, duration } = await sendRequest({ method: 'GET', url: '/api/network/slow', headers: {}, body: null, skipUI: true });
          renderNet({ endpoint: 'GET /api/network/slow', status: `${response.status}`, time: duration, body: payload });
          return;
        }
        case 'timeout': {
          const timeoutMs = 3000;
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), timeoutMs);
          const start = performance.now();
          try {
            const resp = await fetch('/api/network/timeout', {
              method: 'GET',
              headers: withChaosHeaders({}),
              signal: controller.signal
            });
            clearTimeout(timer);
            const payload = await resp.json();
            renderNet({ endpoint: 'GET /api/network/timeout', status: `${resp.status}`, time: `${Math.round(performance.now() - start)} ms`, body: payload });
          } catch (error) {
            clearTimeout(timer);
            renderNet({ endpoint: 'GET /api/network/timeout', status: 'aborted/timeout', time: `${Math.round(performance.now() - start)} ms`, body: error.message });
            console.error('Timeout demo', error);
          }
          return;
        }
        case 'cancel': {
          const start = performance.now();
          const controller = new AbortController();
          setTimeout(() => controller.abort('User cancelled'), 1200);
          try {
            const resp = await fetch('/api/network/cancel', { headers: withChaosHeaders({}), signal: controller.signal });
            const payload = await resp.json();
            renderNet({ endpoint: 'GET /api/network/cancel', status: `${resp.status}`, time: `${Math.round(performance.now() - start)} ms`, body: payload });
          } catch (error) {
            renderNet({ endpoint: 'GET /api/network/cancel', status: 'cancelled', time: `${Math.round(performance.now() - start)} ms`, body: error.message });
          }
          return;
        }
        case 'double': {
          const key = Date.now();
          const [r1, r2] = await Promise.all([
            sendRequest({ method: 'GET', url: `/api/network/double-submit?key=${key}`, skipUI: true }),
            sendRequest({ method: 'GET', url: `/api/network/double-submit?key=${key}`, skipUI: true })
          ]);
          renderNet({ endpoint: 'GET /api/network/double-submit x2', status: `${r1.response.status}/${r2.response.status}`, time: `${r1.duration} + ${r2.duration}`, body: [r1.payload, r2.payload] });
          return;
        }
        case 'retry': {
          const first = await sendRequest({ method: 'GET', url: '/api/network/retry?key=demo', skipUI: true });
          if (first.response.status >= 500) {
            await sleep(400);
            const second = await sendRequest({ method: 'GET', url: '/api/network/retry?key=demo', skipUI: true });
            renderNet({ endpoint: 'Retry demo', status: `${first.response.status} → ${second.response.status}`, time: `${first.duration} + ${second.duration}`, body: { first: first.payload, second: second.payload } });
            return;
          }
          renderNet({ endpoint: 'Retry demo', status: `${first.response.status}`, time: first.duration, body: first.payload });
          return;
        }
        case 'large': {
          const { response, payload, duration } = await sendRequest({ method: 'GET', url: '/api/network/large', skipUI: true });
          renderNet({ endpoint: 'GET /api/network/large', status: `${response.status}`, time: duration, body: { count: payload.count, sample: payload.items?.slice(0, 3) } });
          return;
        }
        default:
          console.warn('Nieznana akcja network', action);
      }
    } catch (error) {
      renderNet({ endpoint: action, status: 'error', time: '—', body: error.message });
    }
  });
});

// --- Cache tab ---
const cacheButtons = document.querySelectorAll('[data-cache]');

const renderCache = ({ endpoint = '—', status = '—', etag = '—', body = '—' }) => {
  // DevTools-first: nie renderujemy wyników na UI
  console.log('%c[Cache Demo]', 'color: #a78bfa; font-weight: bold', `Status: ${status}, ETag: ${etag}`);
  console.log('💡 Sprawdź Network → Headers (ETag, Cache-Control)');
};

let lastEtag = '';

cacheButtons.forEach((btn) => {
  btn.addEventListener('click', async () => {
    const action = btn.dataset.cache;
    try {
      switch (action) {
        case 'first': {
          const resp = await fetch('/api/cache/article', { headers: withChaosHeaders({}) });
          lastEtag = resp.headers.get('ETag') || '';
          const payload = await resp.json();
          renderCache({ endpoint: 'GET /api/cache/article', status: `${resp.status}`, etag: lastEtag || 'brak', body: payload });
          return;
        }
        case 'cached': {
          const resp = await fetch('/api/cache/article', { headers: withChaosHeaders({ 'If-None-Match': lastEtag }) });
          let payload = '(304 brak body)';
          if (resp.status !== 304) {
            payload = await resp.json();
            lastEtag = resp.headers.get('ETag') || lastEtag;
          }
          renderCache({ endpoint: 'GET /api/cache/article (If-None-Match)', status: `${resp.status}`, etag: lastEtag || 'brak', body: payload });
          return;
        }
        case 'force': {
          const resp = await fetch('/api/cache/article?force=true', { headers: withChaosHeaders({}) });
          lastEtag = resp.headers.get('ETag') || '';
          const payload = await resp.json();
          renderCache({ endpoint: 'GET /api/cache/article?force=true', status: `${resp.status}`, etag: lastEtag || 'brak', body: payload });
          return;
        }
        case 'stale': {
          const resp = await fetch('/api/cache/stale', { headers: withChaosHeaders({}) });
          const payload = await resp.json();
          renderCache({ endpoint: 'GET /api/cache/stale', status: `${resp.status}`, etag: resp.headers.get('ETag') || '—', body: payload });
          return;
        }
        default:
          console.warn('Nieznana akcja cache', action);
      }
    } catch (error) {
      renderCache({ endpoint: action, status: 'error', etag: '—', body: error.message });
    }
  });
});

// --- Application tab ---
const appButtons = document.querySelectorAll('[data-app]');
const appTokenLabel = document.getElementById('app-token');
const appStorageLabel = document.getElementById('app-storage');
const appExpiryLabel = document.getElementById('app-expiry');

const APP_TOKEN_KEY = 'app-demo-token';
const APP_EXP_KEY = 'app-demo-expiry';
const APP_STORAGE_KEY = 'app-demo-storage-type';

const setAppToken = ({ token, remember, expiresAt }) => {
  const target = remember ? localStorage : sessionStorage;
  target.setItem(APP_TOKEN_KEY, token);
  target.setItem(APP_EXP_KEY, String(expiresAt));
  localStorage.setItem(APP_STORAGE_KEY, remember ? 'localStorage' : 'sessionStorage');
  appTokenLabel.textContent = token;
  appStorageLabel.textContent = remember ? 'localStorage (Remember me)' : 'sessionStorage (sesja)';
  appExpiryLabel.textContent = new Date(expiresAt).toLocaleTimeString();
};

const clearAppStorage = () => {
  localStorage.removeItem(APP_TOKEN_KEY);
  localStorage.removeItem(APP_EXP_KEY);
  localStorage.removeItem(APP_STORAGE_KEY);
  sessionStorage.removeItem(APP_TOKEN_KEY);
  sessionStorage.removeItem(APP_EXP_KEY);
  appTokenLabel.textContent = '—';
  appStorageLabel.textContent = '—';
  appExpiryLabel.textContent = '—';
};

const getAppToken = () => sessionStorage.getItem(APP_TOKEN_KEY) || localStorage.getItem(APP_TOKEN_KEY);

const renderApp = ({ endpoint = '—', status = '—', time = '—', body = '—' }) => {
  // DevTools-first: nie renderujemy wyników na UI
  console.log('%c[Application Tab]', 'color: #ec4899; font-weight: bold', 'Sprawdź Application → Storage / Cookies');
};

appButtons.forEach((btn) => {
  btn.addEventListener('click', async () => {
    const action = btn.dataset.app;
    try {
      switch (action) {
        case 'login-session': {
          const start = performance.now();
          const resp = await fetch('/api/app/login', { method: 'POST', headers: withChaosHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ remember: false }) });
          const payload = await resp.json();
          const time = `${Math.round(performance.now() - start)} ms`;
          if (resp.ok && payload.token) {
            setAppToken({ token: payload.token, remember: false, expiresAt: Date.now() + 30_000 });
          }
          renderApp({ endpoint: 'POST /api/app/login', status: `${resp.status}`, time, body: payload });
          return;
        }
        case 'login-remember': {
          const start = performance.now();
          const resp = await fetch('/api/app/login', { method: 'POST', headers: withChaosHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ remember: true }) });
          const payload = await resp.json();
          const time = `${Math.round(performance.now() - start)} ms`;
          if (resp.ok && payload.token) {
            setAppToken({ token: payload.token, remember: true, expiresAt: Date.now() + 30_000 });
          }
          renderApp({ endpoint: 'POST /api/app/login (remember)', status: `${resp.status}`, time, body: payload });
          return;
        }
        case 'profile': {
          const token = getAppToken();
          const start = performance.now();
          const resp = await fetch('/api/app/profile', { headers: withChaosHeaders(token ? { Authorization: `Bearer ${token}` } : {}) });
          const time = `${Math.round(performance.now() - start)} ms`;
          let payload = '(brak tokena)';
          try {
            payload = await resp.json();
          } catch (e) {
            payload = '(brak JSON)';
          }
          renderApp({ endpoint: 'GET /api/app/profile', status: `${resp.status}`, time, body: payload });
          return;
        }
        case 'force-expire': {
          sessionStorage.setItem(APP_EXP_KEY, `${Date.now() - 1}`);
          localStorage.setItem(APP_EXP_KEY, `${Date.now() - 1}`);
          appExpiryLabel.textContent = 'wygasł';
          renderApp({ endpoint: 'token expiry', status: 'expired', time: '—', body: 'Ustawiono expiry w przeszłości' });
          return;
        }
        case 'show-token': {
          renderApp({ endpoint: 'token', status: 'local view', time: '—', body: { token: getAppToken(), storage: localStorage.getItem(APP_STORAGE_KEY) || '—' } });
          return;
        }
        case 'clear': {
          clearAppStorage();
          renderApp({ endpoint: 'clear site data', status: 'storage cleared', time: '—', body: 'local/session storage wiped (Application tab)' });
          return;
        }
        default:
          console.warn('Nieznana akcja application', action);
      }
    } catch (error) {
      renderApp({ endpoint: action, status: 'error', time: '—', body: error.message });
    }
  });
});

// --- Console tab ---
const consoleButtons = document.querySelectorAll('[data-console]');

consoleButtons.forEach((btn) => {
  btn.addEventListener('click', async () => {
    const action = btn.dataset.console;
    switch (action) {
      case 'blocker': {
        console.error('console.error blokuje dalszą akcję (symulacja)');
        setTimeout(() => {
          throw new Error('Critical error from business logic');
        }, 0);
        console.log('💡 Otwórz Console i zobacz błąd + stacktrace');
        return;
      }
      case 'external': {
        const script = document.createElement('script');
        script.src = '/assets/external-error.js';
        document.body.appendChild(script);
        console.log('💡 Załadowano zewnętrzny skrypt → zobacz Console (zewnętrzny error)');
        return;
      }
      case 'warn': {
        console.warn('Symulowane ostrzeżenie: deprecated API');
        console.log('💡 Otwórz Console → zobacz żółte ostrzeżenie powyżej');
        return;
      }
      case 'cors': {
        console.log('💡 Fetch do innego originu → oczekiwany CORS error w Console');
        fetch('https://example.com/', { mode: 'cors' })
          .then(() => console.log('CORS demo finished'))
          .catch((err) => console.error('CORS blocked as expected', err));
        return;
      }
      case 'resource': {
        const img = new Image();
        img.src = `/assets/missing-${Date.now()}.png`;
        img.alt = 'broken';
        img.style.display = 'none';
        img.addEventListener('error', () => console.error('Resource load error (404 image).'));
        document.body.appendChild(img);
        console.log('💡 Dodano brakujący asset → zobacz Console + Network (czerwony 404)');
        return;
      }
      default:
        console.warn('Nieznana akcja console', action);
    }
  });
});

// --- Elements tab ---
const overlayDemo = document.getElementById('overlay-demo');
const coveredButton = document.getElementById('covered-button');
const hiddenButton = document.getElementById('hidden-button');
const invisibleButton = document.getElementById('invisible-button');
const tooltipZone = document.getElementById('tooltip-zone');

hiddenButton.style.display = 'none';
invisibleButton.style.opacity = '0';
overlayDemo.addEventListener('click', () => alert('Overlay blokuje klik – usuń go w Elements.'));
coveredButton.addEventListener('click', () => alert('Ten przycisk jest przykryty overlayem, klik nie przejdzie.')); // Do pokazywania w DevTools
tooltipZone.addEventListener('focus', () => tooltipZone.classList.add('hovered'));
tooltipZone.addEventListener('blur', () => tooltipZone.classList.remove('hovered'));
tooltipZone.addEventListener('mouseenter', () => tooltipZone.classList.add('hovered'));
tooltipZone.addEventListener('mouseleave', () => tooltipZone.classList.remove('hovered'));

// --- Responsive tab ---
const hamburger = document.getElementById('hamburger');
const mobileNav = document.getElementById('mobile-nav');
const rwdCopy = document.getElementById('rwd-copy');

hamburger.addEventListener('click', () => {
  if (window.innerWidth < 640) {
    // Bug: nie otwieramy menu na mobile
    console.error('Menu hamburger nie działa na mobile (celowy bug)');
    return;
  }
  mobileNav.hidden = !mobileNav.hidden;
});

const updateRwdCopy = () => {
  if (window.innerWidth < 640) {
    rwdCopy.textContent = 'Tekst mobile: skrócona wersja (pokaż zmianę)';
  } else {
    rwdCopy.textContent = 'Tekst desktop: "Pełny widok"';
    mobileNav.hidden = true;
  }
};

window.addEventListener('resize', updateRwdCopy);
updateRwdCopy();

// --- Performance tab ---
const perfButtons = document.querySelectorAll('[data-perf]');

const renderPerf = ({ endpoint = '—', status = '—', time = '—', body = '—' }) => {
  // DevTools-first: nie renderujemy wyników na UI  
  console.log('%c[Performance]', 'color: #14b8a6; font-weight: bold', 'Sprawdź Network → Timing / Waterfall');
};

perfButtons.forEach((btn) => {
  btn.addEventListener('click', async () => {
    const action = btn.dataset.perf;
    try {
      switch (action) {
        case 'slow': {
          const { response, payload, duration } = await sendRequest({ method: 'GET', url: '/api/perf/slow?delay=3000', skipUI: true });
          renderPerf({ endpoint: 'GET /api/perf/slow', status: `${response.status}`, time: duration, body: payload });
          return;
        }
        case 'spam': {
          const start = performance.now();
          const results = await Promise.all(
            Array.from({ length: 10 }, () => sendRequest({ method: 'GET', url: '/api/perf/ping', skipUI: true }))
          );
          const time = `${Math.round(performance.now() - start)} ms`; // suma
          renderPerf({ endpoint: '10x GET /api/perf/ping', status: results.map((r) => r.response.status).join(','), time, body: '10 requestów w krótkim czasie (zobacz waterfall)' });
          return;
        }
        case 'heavy': {
          const { response, payload, duration } = await sendRequest({ method: 'GET', url: '/api/perf/heavy', skipUI: true });
          renderPerf({ endpoint: 'GET /api/perf/heavy', status: `${response.status}`, time: duration, body: { size: payload.size, sample: payload.items?.slice(0, 2) } });
          return;
        }
        default:
          console.warn('Nieznana akcja perf', action);
      }
    } catch (error) {
      renderPerf({ endpoint: action, status: 'error', time: '—', body: error.message });
    }
  });
});

// --- Security tab ---
const securityButtons = document.querySelectorAll('[data-security]');

securityButtons.forEach((btn) => {
  btn.addEventListener('click', async () => {
    const action = btn.dataset.security;
    try {
      let endpoint = '/api/security/leak';
      if (action === 'admin') endpoint = '/api/security/admin-data';
      if (action === 'over') endpoint = '/api/security/over-permission';
      await sendRequest({ method: 'GET', url: endpoint, skipUI: true });
      console.log('%c[Security]', 'color: #f87171; font-weight: bold', '⚠️ Sprawdź Network → Response – czy są tam dane wrażliwe?');
    } catch (error) {
      console.error('Security test error:', error.message);
    }
  });
});

// --- Debug toolkit ---
const generateDebugBtn = document.getElementById('generate-debug');
const debugOutput = document.getElementById('debug-output');

generateDebugBtn.addEventListener('click', () => {
  const token = getToken();
  const storageDump = { localStorage: { ...localStorage }, sessionStorage: { ...sessionStorage } };
  const info = {
    userAgent: navigator.userAgent,
    time: new Date().toISOString(),
    token,
    storage: storageDump
  };
  debugOutput.textContent = formatBody(info);
});

// --- API Sandbox ---
const sandboxUserList = document.getElementById('sandbox-user-list');
const sandboxRefreshBtn = document.getElementById('sandbox-refresh');
const sandboxAddForm = document.getElementById('sandbox-add-form');
const sandboxPutForm = document.getElementById('sandbox-put-form');
const sandboxPatchForm = document.getElementById('sandbox-patch-form');
const sandboxDeleteForm = document.getElementById('sandbox-delete-form');

const renderUserList = (users) => {
  if (!users || users.length === 0) {
    sandboxUserList.innerHTML = '<p class="muted">Brak użytkowników</p>';
    return;
  }
  
  sandboxUserList.innerHTML = users.map(user => `
    <div class="user-card" data-id="${user.id}">
      <div class="user-info">
        <strong>${user.name}</strong>
        <span class="muted">${user.email}</span>
        <span class="user-role ${user.role}">${user.role}</span>
      </div>
      <div class="user-id">ID: ${user.id}</div>
    </div>
  `).join('');
};

// Odśwież listę użytkowników
sandboxRefreshBtn.addEventListener('click', async () => {
  console.group('%c📋 GET /api/users', 'color: #38bdf8; font-weight: bold');
  console.log('📤 Pobieranie listy użytkowników...');
  
  try {
    const response = await fetch('/api/users', { headers: withChaosHeaders({}) });
    const data = await response.json();
    
    console.log(`%c📥 Status: ${response.status}`, response.ok ? 'color: #4ade80' : 'color: #f87171');
    console.log('📄 Response:', data);
    console.groupEnd();
    
    if (response.ok && data.data) {
      renderUserList(data.data);
    }
  } catch (error) {
    console.error('❌ Błąd:', error);
    console.groupEnd();
  }
});

// Dodaj użytkownika (POST)
sandboxAddForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const name = document.getElementById('sandbox-add-name').value.trim();
  const email = document.getElementById('sandbox-add-email').value.trim();
  const role = document.getElementById('sandbox-add-role').value;
  
  const body = { name, email, role };
  
  console.group('%c➕ POST /api/users', 'color: #4ade80; font-weight: bold');
  console.log('📤 Tworzenie użytkownika:', body);
  
  try {
    const response = await fetch('/api/users', {
      method: 'POST',
      headers: withChaosHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(body)
    });
    const data = await response.json();
    
    console.log(`%c📥 Status: ${response.status} ${response.statusText}`, response.ok ? 'color: #4ade80' : 'color: #f87171');
    console.log('📄 Response:', data);
    console.groupEnd();
    
    if (response.ok) {
      sandboxAddForm.reset();
      // Auto-refresh listy
      sandboxRefreshBtn.click();
    }
  } catch (error) {
    console.error('❌ Błąd:', error);
    console.groupEnd();
  }
});

// Aktualizuj użytkownika (PUT)
sandboxPutForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const id = document.getElementById('sandbox-put-id').value;
  const name = document.getElementById('sandbox-put-name').value.trim();
  const email = document.getElementById('sandbox-put-email').value.trim();
  const role = document.getElementById('sandbox-put-role').value;
  
  const body = { name, email, role };
  
  console.group(`%c✏️ PUT /api/users/${id}`, 'color: #f59e0b; font-weight: bold');
  console.log('📤 Pełna aktualizacja:', body);
  
  try {
    const response = await fetch(`/api/users/${id}`, {
      method: 'PUT',
      headers: withChaosHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(body)
    });
    const data = await response.json();
    
    console.log(`%c📥 Status: ${response.status} ${response.statusText}`, response.ok ? 'color: #4ade80' : 'color: #f87171');
    console.log('📄 Response:', data);
    console.groupEnd();
    
    if (response.ok) {
      sandboxPutForm.reset();
      sandboxRefreshBtn.click();
    }
  } catch (error) {
    console.error('❌ Błąd:', error);
    console.groupEnd();
  }
});

// Zmień email (PATCH)
sandboxPatchForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const id = document.getElementById('sandbox-patch-id').value;
  const email = document.getElementById('sandbox-patch-email').value.trim();
  
  const body = { email };
  
  console.group(`%c📧 PATCH /api/users/${id}/email`, 'color: #a78bfa; font-weight: bold');
  console.log('📤 Zmiana emaila:', body);
  
  try {
    const response = await fetch(`/api/users/${id}/email`, {
      method: 'PATCH',
      headers: withChaosHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(body)
    });
    const data = await response.json();
    
    console.log(`%c📥 Status: ${response.status} ${response.statusText}`, response.ok ? 'color: #4ade80' : 'color: #f87171');
    console.log('📄 Response:', data);
    console.groupEnd();
    
    if (response.ok) {
      sandboxPatchForm.reset();
      sandboxRefreshBtn.click();
    }
  } catch (error) {
    console.error('❌ Błąd:', error);
    console.groupEnd();
  }
});

// Usuń użytkownika (DELETE)
sandboxDeleteForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const id = document.getElementById('sandbox-delete-id').value;
  
  console.group(`%c🗑️ DELETE /api/users/${id}`, 'color: #f87171; font-weight: bold');
  console.log('📤 Usuwanie użytkownika ID:', id);
  
  try {
    const response = await fetch(`/api/users/${id}`, {
      method: 'DELETE',
      headers: withChaosHeaders({})
    });
    
    console.log(`%c📥 Status: ${response.status} ${response.statusText}`, response.ok ? 'color: #4ade80' : 'color: #f87171');
    
    if (response.status === 204) {
      console.log('✅ Użytkownik usunięty (204 No Content)');
    } else {
      const data = await response.json();
      console.log('📄 Response:', data);
    }
    console.groupEnd();
    
    if (response.ok) {
      sandboxDeleteForm.reset();
      sandboxRefreshBtn.click();
    }
  } catch (error) {
    console.error('❌ Błąd:', error);
    console.groupEnd();
  }
});

updateSessionIndicator();
updateAuthMeta();
// DevTools-first: log startowy zamiast wyświetlania na UI
console.log('%c🚀 DevTools Playground gotowy!', 'color: #38bdf8; font-size: 16px; font-weight: bold');
console.log('💡 Otwórz DevTools (F12) i przejdź do zakładki Network → Fetch/XHR');
console.log('💡 Klikaj przyciski w aplikacji i obserwuj requesty w DevTools');
switchTab('tab-playground');
