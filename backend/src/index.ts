import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import { ENV } from "./env";
import publicRoutes from "./routes/public";
import adminRoutes from "./routes/admin";

async function main() {
  await mongoose.connect(ENV.MONGO_URI);
  const app = express();
  app.use(cors({ origin: ENV.CORS_ORIGIN }));
  app.use(express.json({ limit: "1mb" }));
  app.get("/", (req, res) => res.json({ ok: true, version: 1 }));
  app.use("/api", publicRoutes);
  app.use("/api/admin", adminRoutes);
  app.listen(ENV.PORT, () => console.log(`Server on :${ENV.PORT}`));
}
main();
