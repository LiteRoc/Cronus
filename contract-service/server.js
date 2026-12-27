// server.js (ROOT)
import "dotenv/config";
import mongoose from "mongoose";
import { financialStartup } from "./config/financialStartup.js";
import { createApp } from "./app.js";
import connectDB from "./config/db.js";
import { startContractLifecycleCron } from "./src/jobs/contractLifecycleCron.js";

async function start() {
  await connectDB();

  const financial = await financialStartup(mongoose.connection);
  const app = createApp({ financial });
  startContractLifecycleCron();

  const PORT = process.env.PORT || 5001;

  app.listen(PORT, () => {
    console.log(`🚀 Contract Service running on port ${PORT}`);
  });
}

start().catch(() => {
  console.error("Contract startup failed. Check service configuration and financial prerequisites.");
  process.exit(1);
});
