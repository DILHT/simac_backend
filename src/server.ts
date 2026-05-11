import { connectDB } from "./config/db";
import app from "./server/app";
import { env } from "./config/env";
import {
     signAccessToken,
     verifyAccessToken,
     signRefreshToken,
     verifyRefreshToken,
     hashToken,
   } from "@/server/utils/jwt";

   const access = signAccessToken("user123", "admin");
   console.log("Access token:", access);
   console.log("Verify access:", verifyAccessToken(access));

   const refresh = signRefreshToken("user123");
   console.log("Refresh:", refresh);
   console.log("Verify refresh:", verifyRefreshToken(refresh.token));
   console.log("Hash of refresh:", hashToken(refresh.token));

   console.log("Verify bad token:", verifyAccessToken("garbage"));

const startServer = async () => {
  try {
    await connectDB();

    const server = app.listen(env.PORT, () => {
      console.log(`🚀 Server running on port ${env.PORT} [${env.NODE_ENV}]`);
    });

    //Gracefull shutdown
    const shutdown = (signal: string) => {
      console.log(`\n${signal} received. Shutting down...`);
      server.close(() => {
        console.log("Server closed.");
        process.exit(0);
      });
    };

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();
