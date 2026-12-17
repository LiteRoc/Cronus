// app.js (ROOT)
import express from "express";
import cors from "cors";
import qaContracts from "./src/routes/qaContracts.js";
import contractRoutes from "./src/routes/contractRoutes.js";

export function createApp() {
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

  app.use(express.json());

  app.use("/qa", qaContracts);
  app.use("/contracts", contractRoutes);

  return app;
}
