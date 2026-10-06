import express, { type Application } from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import compression from "compression";
import morgan from "morgan";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import yaml from "js-yaml";
import swaggerUi from "swagger-ui-express";
import { env, isProd } from "../config/env";
import { errorHandler, notFound } from "./middleware/error";
import { maintenanceGuard } from "@/server/middleware/maintenance.middleware";
import router from "./routes/routes";
import { passport } from "@/config/passport";

const app: Application = express();

// Everything IP-keyed depends on this: rate limiters, lastLoginIp, audit log.
// Deliberately not `true` — trusting every hop lets callers spoof X-Forwarded-For.
if (env.TRUST_PROXY_HOPS > 0) {
  app.set("trust proxy", env.TRUST_PROXY_HOPS);
} else if (isProd) {
  console.warn(
    "⚠️  TRUST_PROXY_HOPS is 0 in production. If the app sits behind a proxy, " +
      "rate limiting is shared across all clients and audit IPs are wrong. " +
      "Set it to the number of proxies in front of the app (usually 1).",
  );
}

//security & parsing
app.use(helmet());

// Normalised to scheme://host[:port] — an Origin header carries no path or
// trailing slash, so "https://app.example.com/" would match nothing.
// localhost is dev-only: with credentials:true it would otherwise let any
// developer's page call live data.
const normalizeOrigin = (value: string): string | null => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    return new URL(trimmed).origin;
  } catch {
    console.warn(`⚠️  Ignoring malformed CORS origin: ${trimmed}`);
    return null;
  }
};

const allowedOrigins = [
  ...new Set(
    [
      env.FRONTEND_URL,
      ...(env.CORS_ORIGINS?.split(",") ?? []),
      ...(isProd
        ? []
        : [
            "http://localhost:3000",
            "http://localhost:5173",
            "http://localhost:3032",
          ]),
    ]
      .map(normalizeOrigin)
      .filter((o): o is string => o !== null),
  ),
];

console.log(`🔓 CORS origins: ${allowedOrigins.join(", ")}`);

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  }),
);
app.use(
  express.json({
    limit: "10mb",
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(cookieParser());
app.use(passport.initialize());
app.use(compression());

if (!isProd) app.use(morgan("dev"));

// Swagger UI, served in production too (API_DOCS_ENABLED=false takes it down).
// openapi.yaml is read from the working directory at import time and is tracked
// in git, so it ships with the deploy; the try/catch means a missing or invalid
// spec disables the docs rather than taking the whole server down.
//
// NOTE: this publishes a complete map of every endpoint, including admin ones.
// The endpoints themselves stay guarded, but the shape of the API is public.
if (env.API_DOCS_ENABLED === "true") {
  try {
    const spec = yaml.load(
      readFileSync(resolve(process.cwd(), "openapi.yaml"), "utf8"),
    ) as Record<string, unknown>;

    // Helmet sets a strict CSP that blocks Swagger UI's inline scripts; relax it for this path only
    app.use("/api/v1/docs", (_req, res, next) => {
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; img-src 'self' data: https:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'",
      );
      next();
    });
    app.use("/api/v1/docs", swaggerUi.serve, swaggerUi.setup(spec));
  } catch (err) {
    console.warn(
      `⚠️  API docs disabled — could not load openapi.yaml: ${
        err instanceof Error ? err.message : String(err)
      }`,
    );
  }
}

// Before the routes: refuses public writes while maintenance mode is on.
app.use("/api/v1", maintenanceGuard);
app.use("/api/v1", router);

//404 handler (MUST be last)
app.use(notFound);
app.use(errorHandler);

export default app;
