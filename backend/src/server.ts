import dotenv from "dotenv";
import app from "./app";
import { connectDatabase } from "./config/database";
import { initializeSessionMiddleware } from "./config/session";

dotenv.config();
const PORT = process.env.PORT || 3000;

async function startServer() {
  try {
    await connectDatabase();
    initializeSessionMiddleware();
    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Error starting the server", error);
    process.exit(1);
  }
}

startServer();
