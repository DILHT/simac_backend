import express, { type Application } from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import compression from "compression";
import morgan from "morgan";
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

app.use("/api/v1", router);

//404 handler (MUST be last)
app.use(notFound);
app.use(errorHandler);

export default app;
