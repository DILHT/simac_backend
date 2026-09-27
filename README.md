# SIMAC Backend

REST API backend for the SIMAC website, built by **BTDS**. Handles authentication, file uploads, and all server-side features for the platform.

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js + TypeScript |
| Framework | Express 5 |
| Database | MongoDB (Mongoose) |
| Auth | JWT (access + refresh tokens), Google OAuth 2.0 |
| File Uploads | Multer + Cloudinary |
| Validation | Zod |
| Security | Helmet, CORS, bcryptjs, express-rate-limit |

## Prerequisites

- Node.js >= 18
- MongoDB instance (local or Atlas)
- Cloudinary account (for file uploads)
- Google OAuth credentials (for Google login)

## Getting Started

**1. Clone the repository**

```bash
git clone https://github.com/DILHT/simac_backend.git
cd simac_backend
```

**2. Install dependencies**

```bash
npm install
```

**3. Configure environment variables**

```bash
cp .env.example .env
```

Fill in the values in `.env` (see [Environment Variables](#environment-variables) below).

**4. Seed the database (optional)**

```bash
npm run seed
```

Populates every collection with demo data and creates sign-in accounts for each
role — see [Seeding & Resetting Data](#seeding--resetting-data).

**5. Start the development server**

```bash
npm run dev
```

The server runs on `http://localhost:5000` by default. Interactive API docs are
at [http://localhost:5000/api/v1/docs](http://localhost:5000/api/v1/docs).

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start development server with hot reload (tsx watch) |
| `npm run build` | Bundle to `dist/server.js` with tsup |
| `npm start` | Run the compiled production build |
| `npm test` | Run the test suite (vitest) |
| `npm run test:watch` | Run tests in watch mode |
| `npm run lint` | Lint source files with ESLint |
| `npm run type-check` | Type-check without emitting |
| `npm run seed` | Add demo data to the database |
| `npm run seed:fresh -- --yes` | Wipe the database, then seed it |
| `npm run db:reset -- --yes` | Wipe the database only |
| `npm run seed:store` | Seed only the store catalogue |
| `npm run seed:store:clear` | Clear and re-seed the store catalogue |

## Seeding & Resetting Data

Populate a development database with realistic demo data — users, events and
registrations, blogs, news, gallery, enquiries, applications, community records
and the store catalogue.

```bash
npm run seed                   # add demo data alongside whatever is there
npm run seed:fresh -- --yes    # wipe first, then seed
npm run db:reset -- --yes      # wipe only, no seeding
npm run seed -- --seed=123     # vary the generated data
```

Data is **deterministic** by default: faker runs from a fixed seed, so repeated
runs produce identical records and a failing case can be reproduced. Pass
`--seed=<number>` to change it.

After seeding, sign in with any of these (all share the same password):

| Email | Role |
|---|---|
| `admin@simac.test` | admin |
| `manager@simac.test` | manager |
| `staff@simac.test` | staff |
| `customer1@simac.test` … `customer8@simac.test` | customer |

Password: `Password123!`

### Safety

Both destructive commands refuse to run unless they are clearly pointed at a
throwaway database, and print the target host and database name (credentials
stripped) before touching anything:

- `--yes` is always required.
- `--force` is **additionally** required when `NODE_ENV=production`, or when the
  connection string is not obviously local.
- `npm run seed` refuses outright under `NODE_ENV=production`, because every
  seeded account shares the well-known password above.

`db:reset` empties each collection and then rebuilds all indexes from the
current schemas, so a reset database always matches the models.

## Environment Variables

Copy `.env.example` to `.env` and fill in each value:

```bash
cp .env.example .env
```

```env
# Server
NODE_ENV=development
PORT=5000

# Reverse proxies in front of the app (Render/Railway/nginx = 1). Required in
# production for correct client IPs — rate limiting and the audit log need it.
TRUST_PROXY_HOPS=0

# Swagger UI at /api/v1/docs. Served in production too; set false to take it down.
API_DOCS_ENABLED=true

# Database
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/simac

# JWT — auth cookie lifetimes are derived from these
JWT_ACCESS_SECRET=replace_with_strong_random_string_min_32_chars
JWT_REFRESH_SECRET=replace_with_different_strong_random_string
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Frontend
FRONTEND_URL=http://localhost:3000

# Google OAuth (optional — /auth/google disabled when unset)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback

# Gmail SMTP (optional — emails are logged to the console when unset).
# GMAIL_APP_PASSWORD is a Google App Password, not the account password.
EMAIL_FROM_NAME=SIMAC
GMAIL_USER=
GMAIL_APP_PASSWORD=

# Cloudinary (optional — uploads return 503 when unset)
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

#Pay Changu
PAYCHANGU_SECRET_KEY=
PAYCHANGU_WEBHOOK_SECRET=
```

The server validates this with Zod on startup and exits with a clear message if
a required variable is missing or malformed.

**Required** — the server will not start without these:
`MONGODB_URI`, `JWT_ACCESS_SECRET` (32+ chars), `JWT_REFRESH_SECRET` (32+ chars,
different from the access secret), `FRONTEND_URL`, `PAYCHANGU_WEBHOOK_SECRET`.

**Optional, with graceful degradation** — blank is treated as unset:

| Variable | When unset |
|---|---|
| `GMAIL_USER` / `GMAIL_APP_PASSWORD` | Emails are logged to the console instead of sent |
| `CLOUDINARY_*` | Image uploads return `503` |
| `GOOGLE_*` | `/auth/google` is disabled |

**Production notes:**

- `TRUST_PROXY_HOPS=1` on Render or behind any reverse proxy. Left at `0`, every
  visitor shares one rate-limit bucket and the audit log records the proxy's IP
  instead of the client's.
- `FRONTEND_URL` must be the exact production origin — localhost is not allowed
  through CORS in production, so a mismatch fails every browser request.
- Do not set `PORT` on Render; it is injected.

## Project Structure

```
simac_backend/
├── openapi.yaml                ← OpenAPI 3.1 spec served at /api/v1/docs
├── src/
│   ├── config/
│   │   ├── db.ts               ← Mongo connection
│   │   ├── env.ts              ← validated env vars (zod)
│   │   ├── email.ts            ← Gmail SMTP, logs to console when unset
│   │   ├── cloudinary.ts
│   │   └── passport.ts         ← Google OAuth strategy
│   ├── database/seed/
│   │   ├── seed.demo.ts        ← npm run seed / seed:fresh
│   │   ├── reset.ts            ← npm run db:reset
│   │   ├── seed.store.ts       ← npm run seed:store
│   │   ├── seeders/            ← demo.seeder.ts, store.seeder.ts
│   │   └── data/               ← fixed store catalogue data
│   ├── server/
│   │   ├── controllers/        ← one folder per domain; business logic lives here
│   │   ├── models/             ← mongoose schemas, one folder per domain
│   │   ├── routes/             ← express routers, one file per resource
│   │   ├── validations/        ← zod schemas, one folder per domain
│   │   ├── middleware/
│   │   │   ├── auth.middleware.ts    ← requireAuth / requireRole / requirePermission
│   │   │   ├── validate-request.ts   ← zod validation, applies parsed output
│   │   │   ├── rate-limit.ts         ← per-endpoint IP limiters
│   │   │   ├── upload.ts             ← multer + cloudinary
│   │   │   └── error.ts              ← global error handler
│   │   ├── jobs/               ← node-cron tasks (run in-process)
│   │   ├── utils/              ← ApiError, ApiResponse, asyncHandler, jwt, …
│   │   └── app.ts              ← express instance, middleware, route mounting
│   ├── types/
│   │   ├── roles.ts            ← role names (single source of truth)
│   │   ├── permissions.ts      ← role → permission matrix
│   │   └── …                   ← per-domain types and enums
│   ├── scripts/                ← one-off admin scripts
│   └── server.ts               ← entry: connect DB → start cron → listen
├── .env.example
├── tsup.config.ts
└── README.md
```

There is no separate service layer — controllers call the models directly.

## API

All routes are mounted under `/api/v1`. Nothing is served at `/` — a request
there returns a `404` from the API's own handler, which is expected.

### Interactive Documentation

Swagger UI is served from the OpenAPI spec in [`openapi.yaml`](openapi.yaml) and
covers every endpoint:

| Environment | URL |
|---|---|
| Local | [http://localhost:5000/api/v1/docs](http://localhost:5000/api/v1/docs) |
| Production | [https://simac-backend.onrender.com/api/v1/docs](https://simac-backend.onrender.com/api/v1/docs) |

The docs are served in production as well. Set `API_DOCS_ENABLED=false` to take
them down without a redeploy.

> The production URL returns `404` until a build containing `API_DOCS_ENABLED`
> is deployed. On Render's free tier the first request after idle also takes
> up to a minute while the instance wakes.

To try protected endpoints from the UI, call `POST /auth/login` there first —
the browser keeps the session cookie for subsequent requests.

### Health Check

```
GET /api/v1/health
```

Returns uptime, environment and database connection status. Use this as the
health check path for load balancers and for Render.

```json
{
  "success": true,
  "message": "Simac Backend Server is healthy",
  "data": {
    "uptime": 42.3,
    "environment": "production",
    "database": "connected",
    "timestamp": "2026-09-27T19:27:34.291Z"
  }
}
```

### Authentication & Authorization

Auth uses httpOnly cookies, not bearer tokens — send requests with
`credentials: "include"` (fetch) or `withCredentials: true` (axios).

Protected endpoints are gated by **role** and by a named **permission**. Roles
are `admin`, `manager`, `staff`, `customer` and `student`; the permissions each
role holds are defined in source ([`src/types/permissions.ts`](src/types/permissions.ts)),
not editable at runtime. `GET /api/v1/user-management/permissions-matrix`
returns the live matrix. A request that passes the role gate but lacks the
permission receives a `403`.

## License

ISC — see [LICENSE](LICENSE) for details.

## Repository

[https://github.com/DILHT/simac_backend](https://github.com/DILHT/simac_backend)
