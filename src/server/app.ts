import express, { type Application } from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import compression from "compression";
import morgan from "morgan";
import { env, isProd } from "../config/env";
import { errorHandler, notFound } from "./middleware/error";
import { sendResponse } from "./utils/ApiResponse";

const app: Application = express();

//security & parsing
app.use(helmet());
app.use(
  cors({
    origin: [env.FRONTEND_URL, "http://localhost:3000"],
    credentials: true,
  }),
);
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(cookieParser());
app.use(compression());

if (!isProd) app.use(morgan("dev"));

//Health check
app.get("/health", (_req, res) => {
  sendResponse(res, {
    statusCode: 200,
    message: "Server is healthy",
    data: { uptime: process.uptime() },
  });
});

//TODO: mount routes here
//app.use("/api/auth", authRoutes);

//404 handler (MUST be last)
app.use(notFound);
app.use(errorHandler);

export default app;
