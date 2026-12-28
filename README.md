# DevTools Playground

> 🇬🇧 A training app for manual testers to practise browser DevTools (Network, Console, Application); the documentation and the interface are in Polish.

Aplikacja szkoleniowa dla testerów manualnych do nauki narzędzi DevTools (Network, Console, Application). 

**⚠️ Zasada DevTools-first:** Aplikacja celowo **NIE pokazuje** wyników requestów w interfejsie. Wszystkie dane są widoczne **tylko w DevTools**! Wyjątkiem jest zakładka API Sandbox, która wyświetla listę użytkowników.

## 🚀 Uruchomienie

### 1. Instalacja zależności
```bash
npm install
```

### 2. Start serwera (frontend + backend)
```bash
npm start
```

### 3. Otwórz aplikację
Wejdź na [http://localhost:3000](http://localhost:3000)

### 4. Otwórz DevTools
- **F12** lub **Ctrl+Shift+I** (Windows/Linux)
- **Cmd+Option+I** (Mac)
- Przejdź do zakładki **Network** → filtr **Fetch/XHR**

## 🔍 Jak testować?

1. Otwórz DevTools → **Network** → zaznacz **Fetch/XHR**
2. Kliknij dowolny przycisk w aplikacji
3. Obserwuj request w zakładce Network
4. Kliknij request, aby zobaczyć:
   - **Headers** – metoda, URL, nagłówki (w tym Authorization)
   - **Payload** – body wysłane do serwera
   - **Response** – odpowiedź serwera (JSON)
   - **Timing** – czas TTFB, download

## 📋 Lista endpointów API

### REST / HTTP (CRUD)
| Metoda | Endpoint | Opis | Status |
|--------|----------|------|--------|
| GET | `/api/users` | Lista użytkowników | 200 |
| POST | `/api/users` | Utwórz użytkownika | 201 |
| PUT | `/api/users/:id` | Pełna aktualizacja | 200/400/404 |
| PATCH | `/api/users/:id/email` | Zmiana emaila | 200/404 |
| PATCH | `/api/users/:id/upsert` | Upsert | 200/201 |
| DELETE | `/api/users/:id` | Usuń użytkownika | 204/404 |

### Statusy HTTP (błędy)
| Endpoint | Status | Opis |
|----------|--------|------|
| `/api/errors/bad-request` | 400 | Błąd walidacji |
| `/api/errors/unauthorized` | 401 | Brak tokena |
| `/api/errors/forbidden` | 403 | Brak uprawnień |
| `/api/errors/not-found` | 404 | Zasób nie istnieje |
| `/api/errors/server` | 500 | Błąd serwera |
| `/api/errors/unavailable` | 503 | Serwis niedostępny |

### Autentykacja
| Metoda | Endpoint | Opis |
|--------|----------|------|
| POST | `/api/auth/login` | Logowanie (email/login + password) |
| GET | `/api/auth/protected` | Zasób chroniony (wymaga tokena) |
| GET | `/api/auth/admin` | Zasób admina (wymaga roli admin) |
| GET | `/api/secure/profile` | Profil zalogowanego użytkownika |
| GET | `/api/admin/secure` | Dane admina |
| DELETE | `/api/admin/user/:id` | Usuń użytkownika (admin) |

### Network demos
| Endpoint | Opis |
|----------|------|
| `/api/network/slow` | Wolna odpowiedź (2-5s) |
| `/api/network/timeout` | Timeout demo (6s) |
| `/api/network/cancel` | Do testowania abort |
| `/api/network/retry` | Pierwszy 500, kolejny 200 |
| `/api/network/large` | Duży payload (120 rekordów) |

### Cache demos
| Endpoint | Opis |
|----------|------|
| `/api/cache/article` | 200 → 304 z ETag |
| `/api/cache/stale` | Symulacja starych danych |

### Application demos
| Endpoint | Opis |
|----------|------|
| `/api/app/login` | Token z 30s expiry (metoda POST) |
| `/api/app/profile` | Wymaga tokena |

### DevTools demos
| Endpoint | Opis |
|----------|------|
| `/api/devtools/network-ok-no-ui` | Request OK, UI nic nie pokazuje |
| `/api/devtools/network-error` | 500 z ukrytym błędem |

### Performance demos
| Endpoint | Opis |
|----------|------|
| `/api/perf/slow` | Wolny endpoint (3s) |
| `/api/perf/ping` | Szybki ping |
| `/api/perf/heavy` | Duży payload |

### Security awareness
| Endpoint | Opis |
|----------|------|
| `/api/security/leak` | Dane wrażliwe w response |
| `/api/security/admin-data` | Admin data bez autoryzacji |
| `/api/security/over-permission` | Zbyt szerokie uprawnienia |

## ✅ Szybki test czy API działa

```bash
# Test podstawowy
curl http://localhost:3000/api/users

# Test logowania
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"login":"admin","password":"admin123"}'

# Test z tokenem
curl http://localhost:3000/api/secure/profile \
  -H "Authorization: Bearer token-admin"
```

## 🔐 Dane logowania

| Login | Email | Hasło | Rola | Token |
|-------|-------|-------|------|-------|
| admin | admin@example.com | admin123 | admin | token-admin |
| user | user@example.com | user123 | user | token-user |

## 🛠️ Debug Tips

### Widzisz 404?
- Sprawdź czy serwer działa (`npm start`)
- Sprawdź URL w Network → czy ścieżka jest poprawna

### Widzisz 401?
- Sprawdź token w Application → Local Storage
- Zaloguj się ponownie

### Widzisz 403?
- Token jest OK, ale brak uprawnień
- Spróbuj z tokenem admina

### Nic się nie dzieje po kliknięciu?
- Otwórz Console – może jest błąd JS
- Sprawdź Network – może request nie wyszedł

## 📁 Struktura projektu

```
├── server.js          # Backend Express (API + static files)
├── public/
│   ├── index.html     # Frontend HTML
│   ├── app.js         # Frontend JavaScript
│   └── styles.css     # Style CSS
├── package.json
└── README.md
```

## 🎯 Zakładki aplikacji

- **DevTools Playground** – podstawowe case'y REST/HTTP
- **Auth Flow** – logowanie, tokeny, 401/403
- **API Sandbox** – tworzenie, edycja i usuwanie użytkowników
- **API Docs** – Swagger UI (`/api/docs`)
- **Network** – slow API, timeout, abort, retry
- **Cache** – 200 vs 304, ETag
- **Application** – localStorage, sessionStorage, expiry
- **Console** – błędy, ostrzeżenia
- **Elements** – overlay, disabled, hidden
- **Responsive** – Device Toolbar, breakpoints
- **Performance** – timing, waterfall
- **Security** – dane wrażliwe, brak autoryzacji
- **Accessibility** – a11y checki
- **Debug Toolkit** – checklist, HAR, bug template

## 👤 Autor

Projekt tworzy **Radosław Wasik**: [rwasik.pl](https://rwasik.pl).

Szukasz gotowych promptów do pracy testera z AI? Zajrzyj do darmowego [Prompt Hub dla testerów i QA](https://prompty.rwasik.pl).

## 📄 Licencja

Projekt jest dostępny na [licencji MIT](./LICENSE).
