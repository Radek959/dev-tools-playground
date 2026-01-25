const express = require('express');
const path = require('path');
const swaggerUi = require('swagger-ui-express');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const TOKENS = {
  admin: 'token-admin',
  user: 'token-user'
};

const ACCOUNTS = [
  { login: 'admin', email: 'admin@example.com', password: 'admin123', role: 'admin', name: 'Anna Admin', token: TOKENS.admin },
  { login: 'user', email: 'user@example.com', password: 'user123', role: 'user', name: 'Ula User', token: TOKENS.user }
];

const TOKEN_TO_ACCOUNT = Object.fromEntries(ACCOUNTS.map((a) => [a.token, a]));

const users = [
  { id: 1, name: 'Alicja Tester', email: 'alicja@example.com', role: 'user' },
  { id: 2, name: 'Bartek QA', email: 'bartek@example.com', role: 'admin' }
];

let nextUserId = 3;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const randomBetween = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

const shouldSimulateSlow = (req) => req.get('x-simulate-slow') === 'true';

const applyChaos = async (req, res) => {
  if (shouldSimulateSlow(req)) {
    await wait(randomBetween(700, 1400));
  }
  if (req.get('x-random-error') === 'true' && Math.random() < 0.35) {
    res.status(500).json({ message: 'Losowy błąd serwera (chaos mode)' });
    return true;
  }
  return false;
};

const validateEmail = (email) => /.+@.+\..+/.test(email || '');

const findAccount = ({ login, email }) => {
  if (login) {
    return ACCOUNTS.find((a) => a.login === login);
  }
  if (email) {
    return ACCOUNTS.find((a) => a.email === email);
  }
  return null;
};

const requireToken = (req) => {
  const header = req.get('authorization') || '';
  const token = header.replace('Bearer ', '').trim();
  if (!token) return null;
  const account = TOKEN_TO_ACCOUNT[token];
  return account ? { token, role: account.role, account } : null;
};

// --- A) REST / HTTP – metody i różnice ---
app.get('/api/users', async (_req, res) => {
  await wait(280);
  res.status(200).json({ status: 'ok', data: users });
});

app.post('/api/users', async (req, res) => {
  await wait(320);
  const { name, email, role = 'user' } = req.body || {};
  const newUser = { id: nextUserId++, name, email, role };
  users.push(newUser);
  res.status(201).json({ status: 'created', data: newUser });
});

app.put('/api/users/:id', async (req, res) => {
  await wait(250);
  const { name, email, role } = req.body || {};
  if (!name || !email || !role) {
    return res.status(400).json({ status: 'error', message: 'Brakuje wymaganych pól: name, email, role' });
  }
  const id = Number(req.params.id);
  const existing = users.find((u) => u.id === id);
  if (!existing) {
    return res.status(404).json({ status: 'error', message: 'Użytkownik nie istnieje' });
  }
  Object.assign(existing, { name, email, role });
  res.status(200).json({ status: 'ok', data: existing });
});

app.patch('/api/users/:id/email', async (req, res) => {
  await wait(220);
  const id = Number(req.params.id);
  const existing = users.find((u) => u.id === id);
  if (!existing) {
    return res.status(404).json({ status: 'error', message: 'Nie znaleziono użytkownika' });
  }
  const { email } = req.body || {};
  existing.email = email || existing.email;
  res.status(200).json({ status: 'ok', data: existing });
});

app.patch('/api/users/:id/upsert', async (req, res) => {
  await wait(240);
  const id = Number(req.params.id);
  const { name = 'Nowy', email = 'new@example.com', role = 'user' } = req.body || {};
  const existing = users.find((u) => u.id === id);
  if (existing) {
    Object.assign(existing, { name, email, role });
    return res.status(200).json({ status: 'updated', data: existing });
  }
  const created = { id, name, email, role };
  users.push(created);
  return res.status(201).json({ status: 'created', data: created });
});

app.delete('/api/users/:id', async (req, res) => {
  await wait(180);
  const id = Number(req.params.id);
  const index = users.findIndex((u) => u.id === id);
  if (index === -1) {
    return res.status(404).json({ status: 'error', message: 'Użytkownik już usunięty' });
  }
  users.splice(index, 1);
  res.status(204).send();
});

// --- B) Statusy HTTP – typowe błędy ---
app.get('/api/errors/bad-request', (_req, res) => {
  res.status(400).json({ error: 'Niepoprawny email w formularzu' });
});

app.get('/api/errors/unauthorized', (_req, res) => {
  res.status(401).json({ error: 'Brak tokena, zaloguj się' });
});

app.get('/api/errors/forbidden', (_req, res) => {
  res.status(403).json({ error: 'Brak uprawnień do panelu admina' });
});

app.get('/api/errors/not-found', (_req, res) => {
  res.status(404).json({ error: 'Endpoint lub zasób nie istnieje' });
});

app.get('/api/errors/server', (_req, res) => {
  res.status(500).json({ error: 'Internal Server Error', traceId: 'ERR-500-DEMO' });
});

app.get('/api/errors/unavailable', (_req, res) => {
  res.status(503).json({ error: 'Service temporarily unavailable', incident: 'INC-503-DEMO' });
});

// --- C) Authentication vs Authorization ---
app.post('/api/auth/login', async (req, res) => {
  await wait(350);
  const { login, email, password } = req.body || {};

  if (!password || (!login && !email)) {
    return res.status(400).json({ message: 'Wymagane pola: email lub login oraz password' });
  }

  if (email && !validateEmail(email)) {
    return res.status(400).json({ message: 'Niepoprawny format email' });
  }

  const account = findAccount({ login, email });
  if (!account) {
    return res.status(401).json({ message: 'Użytkownik nie istnieje' });
  }

  if (account.password !== password) {
    return res.status(401).json({ message: 'Złe hasło' });
  }

  return res.status(200).json({
    message: 'Login OK',
    token: account.token,
    role: account.role,
    email: account.email,
    name: account.name,
    storage: 'localStorage + cookie'
  });
});

app.get('/api/auth/protected', (req, res) => {
  const session = requireToken(req);
  if (!session) {
    return res.status(401).json({ message: 'Brak tokena' });
  }
  return res.status(200).json({ message: 'Dane chronione', scope: 'user' });
});

app.get('/api/secure/profile', (req, res) => {
  const session = requireToken(req);
  if (!session) {
    return res.status(401).json({ message: 'Brak tokena' });
  }
  const { account } = session;
  return res.status(200).json({
    email: account.email,
    name: account.name,
    role: account.role,
    department: 'QA',
    features: ['devtools', 'network', 'console'],
    lastLogin: '2024-12-31T23:59:59Z'
  });
});

app.get('/api/auth/admin', (req, res) => {
  const session = requireToken(req);
  if (!session) {
    return res.status(401).json({ message: 'Brak tokena' });
  }
  if (session.role !== 'admin') {
    return res.status(403).json({ message: 'Brak uprawnień admina' });
  }
  return res.status(200).json({ message: 'Witaj w panelu admina', scope: 'admin' });
});

app.get('/api/admin/secure', (req, res) => {
  const session = requireToken(req);
  if (!session) {
    return res.status(401).json({ message: 'Brak tokena' });
  }
  if (session.role !== 'admin') {
    return res.status(403).json({ message: 'Brak uprawnień admina' });
  }
  return res.status(200).json({ message: 'Dane admina', audit: 'SECURE-OK' });
});

app.delete('/api/admin/user/:id', (req, res) => {
  const session = requireToken(req);
  if (!session) {
    return res.status(401).json({ message: 'Brak tokena' });
  }
  if (session.role !== 'admin') {
    return res.status(403).json({ message: 'Brak uprawnień admina' });
  }
  const id = Number(req.params.id);
  console.log('Admin delete demo', { id });
  return res.status(204).send();
});

// --- D) DevTools – „kliknąłem i nic się nie stało” ---
app.get('/api/devtools/network-ok-no-ui', async (_req, res) => {
  await wait(300);
  res.status(200).json({ message: 'Request OK, ale UI tego nie pokaże' });
});

app.get('/api/devtools/network-error', async (_req, res) => {
  await wait(300);
  res.status(500).json({ message: 'Symulacja błędu 500' });
});

// --- E) Stateless ---
app.get('/api/stateless/needs-token', (req, res) => {
  const session = requireToken(req);
  if (!session) {
    return res.status(401).json({ message: 'Brak tokena w nagłówku Authorization' });
  }
  const correlationId = req.get('x-correlation-id') || 'missing-correlation-id';
  return res.status(200).json({ message: 'Token zaakceptowany', correlationId });
});

app.post('/api/stateless/payload', async (req, res) => {
  await wait(400);
  const size = JSON.stringify(req.body || {}).length;
  res.status(200).json({ message: 'Payload odebrany', size });
});

// --- H) Incident vs Bug ---
app.get('/api/bug/balance', (_req, res) => {
  res.status(200).json({ balance: -1250, currency: 'PLN', note: 'Dane logicznie błędne (bug)' });
});

app.get('/api/incident/outage', (_req, res) => {
  res.status(503).json({ incident: 'INC-PLAYGROUND', message: 'System chwilowo niedostępny' });
});

// --- Swagger / OpenAPI ---
const openapiSpec = {
  openapi: '3.0.0',
  info: {
    title: 'DevTools Playground API',
    version: '1.1.0',
    description: 'Mock API do warsztatów DevTools, auth flow i statusów HTTP.'
  },
  servers: [{ url: 'http://localhost:3000' }],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }
    },
    schemas: {
      LoginRequest: {
        type: 'object',
        required: ['password'],
        properties: {
          email: { type: 'string', format: 'email', example: 'admin@example.com' },
          login: { type: 'string', example: 'admin' },
          password: { type: 'string', example: 'admin123' }
        }
      },
      LoginResponse: {
        type: 'object',
        properties: {
          message: { type: 'string' },
          token: { type: 'string' },
          role: { type: 'string', enum: ['user', 'admin'] },
          email: { type: 'string', format: 'email' },
          name: { type: 'string' },
          storage: { type: 'string' }
        }
      },
      Profile: {
        type: 'object',
        properties: {
          email: { type: 'string', format: 'email' },
          name: { type: 'string' },
          role: { type: 'string' },
          department: { type: 'string' },
          features: { type: 'array', items: { type: 'string' } }
        }
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          message: { type: 'string' },
          error: { type: 'string' }
        }
      }
    }
  },
  paths: {
    '/api/auth/login': {
      post: {
        summary: 'Logowanie (email lub login)',
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } }
          }
        },
        responses: {
          200: { description: 'Login OK', content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginResponse' } } } },
          400: { description: 'Walidacja', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          401: { description: 'Złe dane', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } }
        }
      }
    },
    '/api/secure/profile': {
      get: {
        summary: 'Profil zalogowanego użytkownika',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Profil', content: { 'application/json': { schema: { $ref: '#/components/schemas/Profile' } } } },
          401: { description: 'Brak tokena', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } }
        }
      }
    },
    '/api/admin/secure': {
      get: {
        summary: 'Zasób admina',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Dane admina' },
          401: { description: 'Brak tokena' },
          403: { description: 'Brak uprawnień' }
        }
      }
    },
    '/api/admin/user/{id}': {
      delete: {
        summary: 'Usunięcie użytkownika (admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer', example: 7 } }],
        responses: {
          204: { description: 'Usunięto' },
          401: { description: 'Brak tokena' },
          403: { description: 'Brak uprawnień' }
        }
      }
    },
    '/api/errors/bad-request': { get: { summary: '400 Bad Request', responses: { 400: { description: 'Walidacja' } } } },
    '/api/errors/server': { get: { summary: '500 Internal Server Error', responses: { 500: { description: 'Błąd serwera' } } } },
    '/api/errors/unavailable': { get: { summary: '503 Service Unavailable', responses: { 503: { description: 'Incydent/awaria' } } } }
  }
};

app.get('/api/openapi.json', (_req, res) => {
  res.json(openapiSpec);
});

// Swagger UI w trybie devtools (łatwe do pokazania)
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapiSpec, { customCss: '.swagger-ui { background: #0f172a; } .topbar { display:none; }' }));

// --- Network tab demos ---
const retryState = new Map();

app.get('/api/network/slow', async (req, res) => {
  const min = Number(req.query.min) || 2000;
  const max = Number(req.query.max) || 5000;
  const delay = randomBetween(min, max);
  await wait(delay);
  if (await applyChaos(req, res)) return;
  res.json({ message: 'Slow API done', delay });
});

app.get('/api/network/timeout', async (req, res) => {
  const delay = Number(req.query.delay) || 6000;
  await wait(delay);
  if (await applyChaos(req, res)) return;
  res.json({ message: 'Ukończono po opóźnieniu', delay });
});

app.get('/api/network/cancel', async (req, res) => {
  await wait(4500);
  if (await applyChaos(req, res)) return;
  res.json({ message: 'Zakończono mimo potencjalnego abortu', finished: true });
});

app.get('/api/network/double-submit', async (req, res) => {
  await wait(randomBetween(200, 800));
  if (await applyChaos(req, res)) return;
  res.json({ message: 'Zapis przyjęty', id: Date.now(), duplicateKey: req.query.key || 'none' });
});

app.get('/api/network/retry', async (req, res) => {
  const key = req.query.key || 'default';
  const attempt = retryState.get(key) || 0;
  retryState.set(key, attempt + 1);
  await wait(200 + attempt * 120);
  if (await applyChaos(req, res)) return;
  if (attempt === 0) {
    return res.status(500).json({ message: 'Pierwsza próba nieudana', attempt: attempt + 1 });
  }
  res.json({ message: 'Kolejna próba OK', attempt: attempt + 1 });
});

app.get('/api/network/large', async (req, res) => {
  await wait(320);
  if (await applyChaos(req, res)) return;
  const items = Array.from({ length: 120 }, (_, i) => ({
    id: i + 1,
    label: `record-${i + 1}`,
    payload: 'x'.repeat(128)
  }));
  res.json({ count: items.length, items });
});

// --- Cache tab demos ---
let cacheEtag = `W/"demo-${Date.now()}"`;
let cachePayloadVersion = 1;

app.get('/api/cache/article', async (req, res) => {
  if (await applyChaos(req, res)) return;
  const ifNoneMatch = req.get('if-none-match');
  if (ifNoneMatch && ifNoneMatch === cacheEtag && !req.query.force) {
    return res.status(304).end();
  }
  cachePayloadVersion += 1;
  cacheEtag = `W/"demo-${cachePayloadVersion}"`;
  res.set('ETag', cacheEtag);
  res.set('Cache-Control', 'public, max-age=60');
  res.json({
    title: 'Aktualności QA',
    version: cachePayloadVersion,
    updatedAt: new Date().toISOString(),
    note: '200 przy pierwszym odczycie, 304 gdy ETag pasuje'
  });
});

app.get('/api/cache/stale', async (req, res) => {
  if (await applyChaos(req, res)) return;
  res.set('Cache-Control', 'public, max-age=3600');
  res.json({
    title: 'Stare dane (symulacja) ',
    version: 'cached-legacy',
    updatedAt: '2024-01-01T00:00:00Z',
    warning: 'UI pokazuje nieaktualne dane z cache'
  });
});

// --- Application tab demos ---
const APP_TOKENS = new Map();

const buildAppToken = ({ remember }) => {
  const token = `app-${Date.now()}-${Math.floor(Math.random() * 9999)}`;
  const expiresAt = Date.now() + 30_000;
  APP_TOKENS.set(token, { expiresAt, remember: Boolean(remember) });
  return { token, expiresAt, remember: Boolean(remember) };
};

const getAppSession = (req) => {
  const header = req.get('authorization') || '';
  const token = header.replace('Bearer ', '').trim();
  if (!token) return null;
  const entry = APP_TOKENS.get(token);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) return 'expired';
  return { token, ...entry };
};

app.post('/api/app/login', async (req, res) => {
  await wait(220);
  if (await applyChaos(req, res)) return;
  const { email = 'qa@example.com', remember = false } = req.body || {};
  const session = buildAppToken({ remember });
  res.json({
    message: 'Login OK (symulacja)',
    email,
    token: session.token,
    expiresInSeconds: 30,
    remember,
    storage: remember ? 'localStorage' : 'sessionStorage'
  });
});

app.get('/api/app/profile', async (req, res) => {
  if (await applyChaos(req, res)) return;
  const session = getAppSession(req);
  if (!session) return res.status(401).json({ message: 'Brak lub nieznany token' });
  if (session === 'expired') return res.status(401).json({ message: 'Token wygasł (30s demo)' });
  res.json({
    email: 'qa.user@example.com',
    role: 'user',
    features: ['cache', 'network', 'console'],
    tokenExpiresAt: new Date(session.expiresAt).toISOString()
  });
});

app.post('/api/app/logout', (_req, res) => {
  res.json({ message: 'Session cleared client-side' });
});

// --- Console tab demos ---
app.get('/assets/external-error.js', (_req, res) => {
  res.type('application/javascript');
  res.send('console.error("External script error demo"); throw new Error("External dependency failed");');
});

// --- Performance tab demos ---
app.get('/api/perf/slow', async (req, res) => {
  const delay = Number(req.query.delay) || 3000;
  await wait(delay);
  if (await applyChaos(req, res)) return;
  res.json({ message: 'Wolna odpowiedź', delay });
});

app.get('/api/perf/heavy', async (req, res) => {
  await wait(500);
  if (await applyChaos(req, res)) return;
  const items = Array.from({ length: 200 }, (_, i) => ({
    id: i + 1,
    text: `payload-${i + 1}`,
    data: 'y'.repeat(256)
  }));
  res.json({ message: 'Duży payload', size: items.length, items });
});

app.get('/api/perf/ping', async (req, res) => {
  await wait(120);
  if (await applyChaos(req, res)) return;
  res.json({ ok: true, ts: Date.now() });
});

// --- Security awareness demos ---
app.get('/api/security/leak', async (req, res) => {
  if (await applyChaos(req, res)) return;
  res.json({
    id: 7,
    email: 'customer@example.com',
    passwordHash: 'pbkdf2:sha256:150000$demoHash',
    internalNotes: 'Tylko dla adminów',
    comment: 'To dane, których nie powinno tu być'
  });
});

app.get('/api/security/admin-data', async (req, res) => {
  if (await applyChaos(req, res)) return;
  res.json({
    message: 'Dane admina dostępne bez autoryzacji (bug)',
    featureFlags: ['can_delete_users', 'can_view_audit']
  });
});

app.get('/api/security/over-permission', async (req, res) => {
  if (await applyChaos(req, res)) return;
  res.json({
    userId: 3,
    email: 'user@example.com',
    role: 'user',
    permissions: ['read', 'write', 'admin:delete'],
    warning: 'Zbyt szerokie uprawnienia w response'
  });
});

app.listen(PORT, () => {
  console.log(`DevTools demo server listening on http://localhost:${PORT}`);
});
