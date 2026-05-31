const start = Date.now();
try {
  const res = await fetch("https://api.cloudinary.com/v1_1/demo/image/upload");
  console.log("✅ Reached Cloudinary:", res.status, `(${Date.now() - start}ms)`);
} catch (err) {
  console.log("❌ Node cannot reach Cloudinary:", err.message, `(${Date.now() - start}ms)`);
}