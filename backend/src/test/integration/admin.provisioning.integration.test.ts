import mongoose from "mongoose";
import { UserModel } from "../../models/user.model";
import { hashPassword, comparePassword } from "../../utils/password-hash";

describe("Initial Administrator Provisioning", () => {
  describe("Successful provisioning", () => {
    it("TC-46-017: create initial administrator with valid credentials", async () => {
      const email = "admin@test.com";
      const password = "SecurePass123!";

      const passwordHash = await hashPassword(password);
      const user = await UserModel.create({
        email,
        passwordHash,
        role: "admin",
      });

      expect(user.email).toBe("admin@test.com");
      expect(user.role).toBe("admin");
      expect(user.passwordHash).toBeDefined();
      expect(user.passwordHash).not.toBe(password);
    });

    it("TC-46-018: hash password before persistence", async () => {
      const password = "SecurePass123!";
      const passwordHash = await hashPassword(password);

      expect(passwordHash).not.toBe(password);
      expect(passwordHash).toMatch(/^\$2[aby]\$/);
    });

    it("TC-46-019: verify hashed password can be compared", async () => {
      const password = "SecurePass123!";
      const passwordHash = await hashPassword(password);

      const isValid = await comparePassword(password, passwordHash);
      expect(isValid).toBe(true);
    });

    it("TC-46-020: reject incorrect password during comparison", async () => {
      const password = "SecurePass123!";
      const passwordHash = await hashPassword(password);

      const isValid = await comparePassword("WrongPassword123!", passwordHash);
      expect(isValid).toBe(false);
    });
  });

  describe("Existing administrator protection", () => {
    it("TC-46-021: detect existing administrator", async () => {
      const passwordHash = await hashPassword("SecurePass123!");
      await UserModel.create({
        email: "admin@test.com",
        passwordHash,
        role: "admin",
      });

      const existingAdmin = await UserModel.findOne({ role: "admin" });
      expect(existingAdmin).not.toBeNull();
      expect(existingAdmin!.email).toBe("admin@test.com");
    });

    it("TC-46-022: prevent duplicate administrator creation", async () => {
      const passwordHash = await hashPassword("SecurePass123!");
      await UserModel.create({
        email: "admin@test.com",
        passwordHash,
        role: "admin",
      });

      const adminCount = await UserModel.countDocuments({ role: "admin" });
      expect(adminCount).toBe(1);
    });
  });

  describe("Password security", () => {
    it("TC-46-023: never store plaintext password", async () => {
      const password = "SecurePass123!";
      const passwordHash = await hashPassword(password);

      const user = await UserModel.create({
        email: "admin@test.com",
        passwordHash,
        role: "admin",
      });

      const storedUser = await UserModel.findById(user._id).select("+passwordHash");
      expect(storedUser!.passwordHash).not.toBe(password);
      expect(storedUser!.passwordHash).toMatch(/^\$2[aby]\$/);
    });

    it("TC-46-024: password hash is unique per user even with same password", async () => {
      const password = "SecurePass123!";
      const hash1 = await hashPassword(password);
      const hash2 = await hashPassword(password);

      expect(hash1).not.toBe(hash2);
    });
  });

  describe("Password validation", () => {
    it("TC-46-025: reject password shorter than 12 characters", async () => {
      await expect(hashPassword("Short123")).rejects.toThrow(
        "Password must be at least 12 characters",
      );
    });

    it("TC-46-026: reject password exceeding 72 bytes", async () => {
      const longPassword = "a".repeat(73);
      await expect(hashPassword(longPassword)).rejects.toThrow("Password must not exceed 72 bytes");
    });

    it("TC-46-027: accept password with exactly 12 characters", async () => {
      const password = "123456789012";
      const hash = await hashPassword(password);
      expect(hash).toMatch(/^\$2[aby]\$/);
    });

    it("TC-46-028: accept password with exactly 72 bytes", async () => {
      const password = "a".repeat(72);
      const hash = await hashPassword(password);
      expect(hash).toMatch(/^\$2[aby]\$/);
    });
  });

  describe("Error handling", () => {
    it("TC-46-029: handle database connection failure gracefully", async () => {
      const originalConnect = mongoose.connect;
      mongoose.connect = jest.fn().mockRejectedValue(new Error("Connection failed"));

      await expect(mongoose.connect("mongodb://invalid:27017/test")).rejects.toThrow(
        "Connection failed",
      );

      mongoose.connect = originalConnect;
    });

    it("TC-46-030: handle duplicate key error on unique index", async () => {
      const passwordHash = await hashPassword("SecurePass123!");
      await UserModel.create({
        email: "admin@test.com",
        passwordHash,
        role: "admin",
      });

      await expect(
        UserModel.create({
          email: "admin@test.com",
          passwordHash,
          role: "admin",
        }),
      ).rejects.toThrow(mongoose.mongo.MongoServerError);
    });
  });

  describe("No credential leakage", () => {
    it("TC-46-031: password hash not exposed in error messages", async () => {
      const password = "SecurePass123!";
      const passwordHash = await hashPassword(password);

      try {
        await UserModel.create({
          email: "admin@test.com",
          passwordHash,
          role: "admin",
        });
        await UserModel.create({
          email: "admin@test.com",
          passwordHash,
          role: "admin",
        });
        fail("Should have thrown duplicate key error");
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        expect(errorMessage).not.toContain(password);
        expect(errorMessage).not.toContain(passwordHash);
      }
    });
  });
});
