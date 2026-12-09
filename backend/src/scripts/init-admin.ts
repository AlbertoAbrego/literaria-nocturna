import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDatabase } from "../config/database";
import { UserModel } from "../models/user.model";
import { hashPassword } from "../utils/password-hash";

dotenv.config();

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function provisionAdmin(): Promise<void> {
  const rawEmail = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!rawEmail || !password) {
    console.error("ADMIN_EMAIL and ADMIN_PASSWORD environment variables are required.");
    process.exit(1);
  }

  const email = rawEmail.trim().toLowerCase();

  if (!EMAIL_PATTERN.test(email)) {
    console.error("ADMIN_EMAIL must be a valid email address.");
    process.exit(1);
  }

  try {
    await connectDatabase();

    await UserModel.syncIndexes();

    const existingAdmin = await UserModel.findOne({ role: "admin" });
    if (existingAdmin) {
      console.log("Administrator already provisioned. No changes made.");
      await mongoose.disconnect();
      process.exit(0);
    }

    const passwordHash = await hashPassword(password);

    await UserModel.create({
      email,
      passwordHash,
      role: "admin",
    });

    console.log("Initial administrator provisioned successfully.");
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Provisioning failed:", message);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  }
}

provisionAdmin();
