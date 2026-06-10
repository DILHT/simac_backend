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
import router from "./routes/routes";
import { passport } from "@/config/passport";

const app: Application = express();

//security & parsing
app.use(helmet());
app.use(
  cors({
    origin: [env.FRONTEND_URL, "http://localhost:3000"],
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

// Swagger UI — only served outside production
if (!isProd) {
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
}

app.use("/api/v1", router);

//404 handler (MUST be last)
app.use(notFound);
app.use(errorHandler);

export default app;
