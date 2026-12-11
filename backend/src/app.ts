import express from "express";
import helmet from "helmet";
import cors from "cors";
import { corsOptions } from "./config/cors";
import { sessionMiddleware } from "./config/session";
import { globalLimiter, healthLimiter } from "./middleware/rate-limit";
import healthRoutes from "./routes/health.routes";
import bookRoutes from "./routes/book.routes";
import authRoutes from "./routes/auth.routes";
import swaggerRoutes from "./routes/swagger.routes";
import { errorHandler } from "./middleware/error.middleware";

const bodyLimit = process.env.REQUEST_BODY_LIMIT || "1mb";

const app = express();

if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

app.use(helmet());
app.use(cors(corsOptions));
app.use(globalLimiter);
app.use(express.json({ limit: bodyLimit }));
app.use(sessionMiddleware);

app.get("/", (_, res) => {
  res.send("Literaria Nocturna API");
});

app.use("/api/health", healthLimiter, healthRoutes);
app.use("/api/books", bookRoutes);
app.use("/api/auth", authRoutes);
app.use("/api", swaggerRoutes);

app.use(errorHandler);

export default app;
