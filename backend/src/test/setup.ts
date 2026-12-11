import fs from "node:fs";
import mongoose from "mongoose";
import { BookModel } from "../models/book.model";
import { UserModel } from "../models/user.model";
import { globalConfigPath } from "./globalSetup";
import { initializeSessionMiddleware } from "../config/session";

jest.setTimeout(20000);

beforeAll(async () => {
  const config = JSON.parse(fs.readFileSync(globalConfigPath, "utf8")) as {
    MONGODB_URI: string;
  };
  await mongoose.connect(config.MONGODB_URI, { dbName: `test-${process.pid}` });
  if (!process.env.SESSION_SECRET) {
    process.env.SESSION_SECRET = "test-session-secret-for-jest";
  }
  if (!process.env.CORS_ORIGIN) {
    process.env.CORS_ORIGIN = "http://localhost:5173";
  }
  initializeSessionMiddleware();
});

beforeEach(async () => {
  await BookModel.deleteMany({});
  await UserModel.deleteMany({});
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
