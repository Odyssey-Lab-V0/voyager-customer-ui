# Kindred Wealth Studio

A premium wealth & asset-management web app.

- **Frontend**: React 19 + Tailwind + Shadcn UI + Recharts + Phosphor icons
- **Backend**: Micronaut 4.10 (Java 17, Maven) with JWT bearer auth, bcrypt, Hibernate JPA on H2
- **Auth**: Email/password signup + login, roles `ADMIN` / `CUSTOMER`
- **Onboarding**: full name, email, phone, country, date of birth
- Portfolio data (assets, transactions, goals) currently lives in browser `localStorage`

```
/app
├── backend/                  # Micronaut Java backend
│   ├── pom.xml
│   ├── src/main/java/com/kindred/
│   │   ├── Application.java
│   │   ├── controller/       # AuthController, MeController, CustomerController
│   │   ├── domain/User.java
│   │   ├── dto/              # Records: SignupRequest, LoginRequest, ...
│   │   ├── init/AdminSeeder.java
│   │   ├── repo/UserRepository.java
│   │   └── security/         # PasswordEncoder, TokenService
│   ├── src/main/resources/application.properties
│   ├── data/                 # H2 file DB lives here (auto-created)
│   └── .env                  # Local env (read by your shell, NOT by Java)
└── frontend/                 # React app
    ├── package.json
    ├── src/
    │   ├── App.js
    │   ├── lib/{api.js, auth.jsx, store.js, format.js}
    │   ├── pages/{Auth,Dashboard,Assets,Transactions,Analytics,Goals}.jsx
    │   └── components/{AppLayout, KPICard, ProtectedRoute, ui/...}
    └── .env                  # Must contain REACT_APP_BACKEND_URL
```

---

## 1 · Prerequisites

| Tool | Version | Notes |
|---|---|---|
| **JDK** | 17 (LTS) | `java -version` should print 17.x |
| **Maven** | 3.8+ | Or use the bundled wrapper `./mvnw` |
| **Node.js** | 18 LTS or 20 LTS | |
| **Yarn** | 1.22+ (Classic) | **Do not use npm** for this project |

### Install on macOS (Homebrew)
```bash
brew install openjdk@17 maven node yarn
sudo ln -sfn $(brew --prefix)/opt/openjdk@17/libexec/openjdk.jdk \
  /Library/Java/JavaVirtualMachines/openjdk-17.jdk
```

### Install on Ubuntu / Debian
```bash
sudo apt-get update
sudo apt-get install -y openjdk-17-jdk maven nodejs
sudo npm i -g yarn       # one-time, just to get the yarn binary
```

### Install on Windows
- JDK 17 from <https://adoptium.net/>
- Maven from <https://maven.apache.org/download.cgi>
- Node.js LTS from <https://nodejs.org/>
- Then `npm i -g yarn`

Verify everything:
```bash
java -version    # 17.x
mvn -v           # Apache Maven 3.8+
node -v          # v18+ or v20+
yarn -v          # 1.22+
```

---

## 2 · Backend (Micronaut)

### 2.1 Configure environment

Create `/app/backend/.env` (or export these in your shell). Defaults are sane for local dev — override `JWT_SECRET` for anything real.

```bash
JWT_SECRET=please-change-to-a-32+-char-random-string
ADMIN_EMAIL=admin@kindred.local
ADMIN_PASSWORD=Admin@12345
H2_FILE=./data/kindred
```

> Micronaut reads these as system / environment properties. If you keep them in `.env`, load them before starting Java:
> ```bash
> set -a && source .env && set +a
> ```

### 2.2 Build

```bash
cd /app/backend
mvn -DskipTests -Denforcer.skip=true package
```

The first build downloads ~150 MB of dependencies (1–3 min). Output:

```
target/backend-0.1.jar      # fat jar — run this
```

### 2.3 Run

```bash
cd /app/backend
mkdir -p data
java -jar target/backend-0.1.jar
```

Expected:
```
io.micronaut.runtime.Micronaut - Startup completed in ~5s. Server Running: http://0.0.0.0:8001
com.kindred.init.AdminSeeder - Seeded ADMIN user: admin@kindred.local
```

### 2.4 Smoke test the API

```bash
curl -s http://localhost:8001/api/health
# {"status":"ok"}

# Signup a customer (full onboarding payload)
curl -s -X POST http://localhost:8001/api/auth/signup \
  -H 'Content-Type: application/json' \
  -d '{
    "fullName":"Eleanor Hayes",
    "email":"eleanor@kindred.test",
    "password":"wealth1234",
    "phone":"+1 555 0100",
    "country":"US",
    "dateOfBirth":"1990-04-12"
  }'

# Login + capture JWT
TOKEN=$(curl -s -X POST http://localhost:8001/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"eleanor@kindred.test","password":"wealth1234"}' \
  | python3 -c "import sys,json;print(json.load(sys.stdin)['token'])")

# Call protected endpoint
curl -s http://localhost:8001/api/me -H "Authorization: Bearer $TOKEN"
```

### 2.5 Endpoint reference

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET`   | `/api/health` | — | Liveness check |
| `POST`  | `/api/auth/signup` | anonymous | Creates `CUSTOMER` |
| `POST`  | `/api/auth/login` | anonymous | Returns `{ token, user }` |
| `GET`   | `/api/me` | any user | Resolves token → user |
| `GET`   | `/api/customers` | `ADMIN` only | List all users |
| `GET`   | `/api/customers/{id}` | `ADMIN` or self | Read profile |
| `PATCH` | `/api/customers/{id}` | `ADMIN` or self | Update onboarding fields |

### 2.6 Seeded admin

```
email:    admin@kindred.local
password: Admin@12345
role:     ADMIN
```
Override via `ADMIN_EMAIL` / `ADMIN_PASSWORD` env vars **before first start** (only created when DB is empty).

### 2.7 Reset the database

```bash
rm -f /app/backend/data/kindred.*
# next start re-seeds the admin user
```

### 2.8 Run tests

```bash
cd /app/backend
mvn -Denforcer.skip=true test
```

---

## 3 · Frontend (React)

### 3.1 Configure environment

> 🛑 **REQUIRED** — without this the app loads but every API call goes to `http://localhost:3000/undefined/api/...` and returns **404**.

Create `/app/frontend/.env` (it is **not** committed; you must create it locally):

```bash
# /app/frontend/.env
REACT_APP_BACKEND_URL=http://localhost:8001
```

Notes:
- No quotes, no trailing slash.
- Create React App reads `.env` **only at startup**. After editing, **stop and restart** `yarn start` (Ctrl+C, then `yarn start`). Hot-reload will not pick up env changes.
- For the hosted preview environment this URL is preset by the platform — don't change it if you're using the deployed backend.

Verify the value is being read by the running dev server:
```bash
# in another terminal
curl -s http://localhost:3000/ | grep -o 'REACT_APP_BACKEND_URL[^"]*' || echo "(it is injected at build, not in HTML — open DevTools > Console)"
```
Easiest check: open the app, DevTools → Console, type:
```js
process // not available in browser; instead look for a green forest banner
```
If the env is missing the app now shows a full-screen forest-green error banner pointing here.

### 3.2 Install & run

```bash
cd /app/frontend
yarn install     # one-time
yarn start       # dev server on http://localhost:3000
```

Vite/CRA hot-reload is enabled. The app proxies all `/api/*` calls through `REACT_APP_BACKEND_URL`.

### 3.3 First-run flow

1. Visit <http://localhost:3000>
2. Click **Create an account** → fill name/email/password → **Continue**
3. Fill phone / country / DOB → **Create account**
4. You land on `/dashboard` — portfolio is auto-seeded in browser `localStorage`

To sign in as the seeded admin: `admin@kindred.local / Admin@12345`.

### 3.4 Production build

```bash
cd /app/frontend
yarn build
# static bundle in /app/frontend/build — serve with any static host
```

---

## 4 · Run both together

In two terminals:

```bash
# Terminal A — backend
cd /app/backend
mvn -DskipTests -Denforcer.skip=true package
java -jar target/backend-0.1.jar
```
```bash
# Terminal B — frontend
cd /app/frontend
yarn start
```

Open <http://localhost:3000>.

### Optional: docker-compose (not provided)

The project doesn't ship a Compose file yet. A minimal one would look like:

```yaml
# docker-compose.yml (not committed)
services:
  backend:
    image: eclipse-temurin:17-jre
    working_dir: /app
    volumes:
      - ./backend/target/backend-0.1.jar:/app/backend.jar:ro
      - ./backend/data:/app/data
    environment:
      JWT_SECRET: change-me
      H2_FILE: /app/data/kindred
    command: ["java", "-jar", "/app/backend.jar"]
    ports: ["8001:8001"]

  frontend:
    image: node:20-alpine
    working_dir: /app
    volumes: ["./frontend:/app"]
    environment:
      REACT_APP_BACKEND_URL: http://localhost:8001
    command: sh -c "yarn install && yarn start"
    ports: ["3000:3000"]
```

---

## 5 · Troubleshooting

| Symptom | Fix |
|---|---|
| **Browser hits `http://localhost:3000/undefined/api/...` and 404s** | `REACT_APP_BACKEND_URL` is missing from `/app/frontend/.env`. Create the file (see § 3.1) and **restart** `yarn start` (CRA only reads `.env` at startup). |
| `/api/health` 502 / connection refused | Backend not up. `java -version` (need 17). Check logs printed by `java -jar`. |
| `Failed to initialize pool: Feature not supported "AUTO_SERVER..."` | Old DB URL setting. Use the shipped `application.properties`. |
| `mvn` enforcer plugin error about `checkSnakeYaml` | Add `-Denforcer.skip=true` to the build (already in instructions). |
| `no main manifest attribute, in target/backend-0.1.jar` | You ran the wrong jar. Use `target/backend-0.1.jar` (the shaded one Micronaut produces); ignore `target/original-backend-0.1.jar`. |
| Frontend shows toast `Login failed` | Backend not reachable at `REACT_APP_BACKEND_URL`. Curl `/api/health` from your laptop. |
| `409 email_taken` on signup | That email already exists in H2. Use a different one or reset DB (§ 2.7). |
| Token expired (`401` after a while) | JWT lasts 2 hours — log in again. |
| Forgot admin password | Reset DB (§ 2.7) and override `ADMIN_PASSWORD` before first start. |

---

## 6 · Project conventions

- Backend ports: `8001` only.
- All backend routes are prefixed with `/api`.
- Use `yarn` (never `npm`) for the frontend.
- Don't hardcode `localhost`/`8001` in frontend code — always read `process.env.REACT_APP_BACKEND_URL`.
- Don't hardcode secrets in code — use env vars (`JWT_SECRET`, `ADMIN_*`, `H2_FILE`).

Happy building.
