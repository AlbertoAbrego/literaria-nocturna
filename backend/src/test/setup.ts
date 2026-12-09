import fs from "node:fs";
import mongoose from "mongoose";
import { BookModel } from "../models/book.model";
import { UserModel } from "../models/user.model";
import { globalConfigPath } from "./globalSetup";

jest.setTimeout(20000);

beforeAll(async () => {
  const config = JSON.parse(fs.readFileSync(globalConfigPath, "utf8")) as {
    MONGODB_URI: string;
  };
  await mongoose.connect(config.MONGODB_URI, { dbName: `test-${process.pid}` });
});

beforeEach(async () => {
  await BookModel.deleteMany({});
  await UserModel.deleteMany({});
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
