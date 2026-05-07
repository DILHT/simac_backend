import mongoose from "mongoose";
import { env } from "./env";

export const connectDB = async(): Promise<void> => {
    try{
        mongoose.set("strictQuery", true);
        const conn = await mongoose.connect(env.MONGODB_URI);
        console.log(`✅MongoDB connected: ${conn.connection.host}`);

        mongoose.connection.on("error", (err) => {
            console.error("MongoDB connection error:", err);
        });

        mongoose.connection.on("disconnected", () => {
            console.warn("MongoDB disconnected");
        });


    } catch(error){
        console.error(" ❌ MongoDB connection error:", error);
        process.exit(1);

        }

}