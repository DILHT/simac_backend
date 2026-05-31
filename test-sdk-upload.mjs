import { v2 as cloudinary } from "cloudinary";
import "dotenv/config";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

const start = Date.now();
try {
  // Upload a tiny remote image by URL (no local file streaming)
  const result = await cloudinary.uploader.upload(
    "https://res.cloudinary.com/demo/image/upload/sample.jpg",
    { folder: "simac/test", timeout: 60000 }
  );
  console.log("✅ SDK upload worked:", result.secure_url, `(${Date.now() - start}ms)`);
} catch (err) {
  console.log("❌ SDK upload failed:", err.message, `(${Date.now() - start}ms)`);
}