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

**4. Start the development server**

```bash
npm run dev
```

The server runs on `http://localhost:5000` by default.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start development server with hot reload (tsx watch) |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run compiled production build |
| `npm run lint` | Lint source files with ESLint |

## Environment Variables

Copy `.env.example` to `.env` and fill in each value:

```env
# Server
NODE_ENV=development
PORT=5000

# Database
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/simac

# JWT — must be at least 32 characters each
JWT_ACCESS_SECRET=replace_with_strong_random_string_min_32_chars
JWT_REFRESH_SECRET=replace_with_different_strong_random_string
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Frontend (used for CORS and cookie domain)
FRONTEND_URL=http://localhost:3000
COOKIE_DOMAIN=localhost

# Google OAuth (optional)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback

# Cloudinary (optional)
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

The server performs strict Zod validation on startup and will exit with a clear error message if any required variable is missing or malformed.

## Project Structure

```
src/
├── config/
│   ├── db.ts          # MongoDB connection
│   └── env.ts         # Environment variable validation (Zod)
├── server/
│   ├── middleware/
│   │   └── error.ts   # Global error handler and 404 handler
│   ├── utils/
│   │   ├── ApiError.ts       # Typed API error class
│   │   ├── ApiResponse.ts    # Standardised API response wrapper
│   │   └── asyncHandler.ts   # Async route handler wrapper
│   └── app.ts         # Express app setup (middleware, routes)
└── server.ts          # Entry point — connects DB and starts server
```

## API

### Health Check

```
GET /health
```

Returns server uptime and status. Useful for load balancers and monitoring.

```json
{
  "status": 200,
  "message": "Server is healthy",
  "data": { "uptime": 42.3 }
}
```

More routes will be mounted at `/api/*` as features are implemented.

## License

ISC — see [LICENSE](LICENSE) for details.

## Repository

[https://github.com/DILHT/simac_backend](https://github.com/DILHT/simac_backend)
