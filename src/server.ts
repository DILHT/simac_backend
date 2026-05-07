import { connectDB } from './config/db';
import app from './server/app';
import { env } from './config/env';

const startServer = async () => {
    try {
        await connectDB();

        const server = app.listen(env.PORT, () => {
            console.log(`🚀 Server running on port ${env.PORT} [${env.NODE_ENV}]`);

        });

        //Gracefull shutdown
        const shutdown = (signal: string) => {
            console.log(`\n${signal} received. Shutting down...`);
            server.close( () => {
                console.log("Server closed.");
                process.exit(0);
            });
        };

        process.on("SIGINT", () => shutdown("SIGINT"));
        process.on("SIGTERM", () => shutdown("SIGTERM"));

    } catch(error){
        console.error("Failed to start server:", error);
        process.exit(1);

    }
};

startServer();