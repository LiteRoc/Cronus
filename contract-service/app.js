// app.js (ROOT)
import express from "express";
import cors from "cors";
import qaContracts from "./src/routes/qaContracts.js";
import contractRoutes from "./src/routes/contractRoutes.js";

import mongoose from "mongoose";
import { authenticateToken } from "./src/middleware/authMiddleware.js";
import { attachCoreClient } from "./src/middleware/forwardCoreHeaders.js";
import { financialRoutes } from "./src/routes/financialRoutes.js";

export function createApp({ financial = {} } = {}) {
  const app = express();

  app.use(
    cors({
      origin: [
	"http://localhost:5173",
	"http://192.168.1.185:5173"
	],
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      credentials: true,
    })
  );

  if (financial.reads === true) {
    app.use("/financial", (req, res, next) => {
      res.set("Cache-Control", "private, no-store");
      next();
    }, authenticateToken, attachCoreClient, express.json(), financialRoutes(mongoose.connection, financial));
    app.use("/financial", (error, _req, res, _next) => {
      const status = error.type === "entity.too.large" ? 413 : 400;
      res.status(status).json({ error: "Invalid financial request" });
    });
  }
  app.use(express.json());
  app.use("/qa", qaContracts);
  app.use("/contracts", contractRoutes);

  return app;
}
