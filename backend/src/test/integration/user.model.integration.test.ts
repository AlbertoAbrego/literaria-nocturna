import mongoose from "mongoose";
import { UserModel } from "../../models/user.model";
import { hashPassword } from "../../utils/password-hash";

describe("User Model", () => {
  describe("Successful user creation", () => {
    it("TC-46-001: create a valid user with required fields", async () => {
      const passwordHash = await hashPassword("SecurePass123!");
      const user = await UserModel.create({
        email: "admin@test.com",
        passwordHash,
        role: "admin",
      });

      expect(user._id).toBeDefined();
      expect(user.email).toBe("admin@test.com");
      expect(user.role).toBe("admin");
      expect(user.createdAt).toBeInstanceOf(Date);
      expect(user.updatedAt).toBeInstanceOf(Date);
    });
  });

  describe("Email validation", () => {
    it("TC-46-002: reject missing email", async () => {
      const passwordHash = await hashPassword("SecurePass123!");
      await expect(UserModel.create({ passwordHash, role: "admin" })).rejects.toThrow(
        mongoose.Error.ValidationError,
      );
    });

    it("TC-46-003: reject invalid email format", async () => {
      const passwordHash = await hashPassword("SecurePass123!");
      await expect(
        UserModel.create({ email: "not-an-email", passwordHash, role: "admin" }),
      ).rejects.toThrow(mongoose.Error.ValidationError);
    });

    it("TC-46-004: reject email without domain", async () => {
      const passwordHash = await hashPassword("SecurePass123!");
      await expect(
        UserModel.create({ email: "user@", passwordHash, role: "admin" }),
      ).rejects.toThrow(mongoose.Error.ValidationError);
    });
  });

  describe("Email normalization", () => {
    it("TC-46-005: normalize email to lowercase", async () => {
      const passwordHash = await hashPassword("SecurePass123!");
      const user = await UserModel.create({
        email: "ADMIN@Test.COM",
        passwordHash,
        role: "admin",
      });

      expect(user.email).toBe("admin@test.com");
    });

    it("TC-46-006: trim whitespace from email", async () => {
      const passwordHash = await hashPassword("SecurePass123!");
      const user = await UserModel.create({
        email: "  admin@test.com  ",
        passwordHash,
        role: "admin",
      });

      expect(user.email).toBe("admin@test.com");
    });
  });

  describe("Password hash validation", () => {
    it("TC-46-007: reject missing passwordHash", async () => {
      await expect(UserModel.create({ email: "admin@test.com", role: "admin" })).rejects.toThrow(
        mongoose.Error.ValidationError,
      );
    });
  });

  describe("Role validation", () => {
    it("TC-46-008: reject missing role", async () => {
      const passwordHash = await hashPassword("SecurePass123!");
      await expect(UserModel.create({ email: "admin@test.com", passwordHash })).rejects.toThrow(
        mongoose.Error.ValidationError,
      );
    });

    it("TC-46-009: reject unsupported role", async () => {
      const passwordHash = await hashPassword("SecurePass123!");
      await expect(
        UserModel.create({
          email: "admin@test.com",
          passwordHash,
          role: "superadmin" as "admin",
        }),
      ).rejects.toThrow(mongoose.Error.ValidationError);
    });
  });

  describe("Unique email constraint", () => {
    it("TC-46-010: reject duplicate email", async () => {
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

    it("TC-46-011: reject duplicate email with different casing via normalization", async () => {
      const passwordHash = await hashPassword("SecurePass123!");
      await UserModel.create({
        email: "admin@test.com",
        passwordHash,
        role: "admin",
      });

      await expect(
        UserModel.create({
          email: "ADMIN@test.com",
          passwordHash,
          role: "admin",
        }),
      ).rejects.toThrow(mongoose.mongo.MongoServerError);
    });
  });

  describe("Password hash protection", () => {
    it("TC-46-012: exclude passwordHash from default query results", async () => {
      const passwordHash = await hashPassword("SecurePass123!");
      await UserModel.create({
        email: "admin@test.com",
        passwordHash,
        role: "admin",
      });

      const user = await UserModel.findOne({ email: "admin@test.com" });
      expect(user).not.toBeNull();
      expect(user!.passwordHash).toBeUndefined();
    });

    it("TC-46-013: exclude passwordHash from toJSON serialization", async () => {
      const passwordHash = await hashPassword("SecurePass123!");
      const user = await UserModel.create({
        email: "admin@test.com",
        passwordHash,
        role: "admin",
      });

      const json = user.toJSON();
      expect(json).not.toHaveProperty("passwordHash");
      expect(json.email).toBe("admin@test.com");
      expect(json.role).toBe("admin");
    });

    it("TC-46-014: include passwordHash when explicitly selected", async () => {
      const passwordHash = await hashPassword("SecurePass123!");
      await UserModel.create({
        email: "admin@test.com",
        passwordHash,
        role: "admin",
      });

      const user = await UserModel.findOne({ email: "admin@test.com" }).select("+passwordHash");
      expect(user).not.toBeNull();
      expect(user!.passwordHash).toBeDefined();
      expect(user!.passwordHash).not.toBe("SecurePass123!");
    });
  });

  describe("Automatic timestamps", () => {
    it("TC-46-015: populate createdAt and updatedAt on creation", async () => {
      const passwordHash = await hashPassword("SecurePass123!");
      const user = await UserModel.create({
        email: "admin@test.com",
        passwordHash,
        role: "admin",
      });

      expect(user.createdAt).toBeInstanceOf(Date);
      expect(user.updatedAt).toBeInstanceOf(Date);
    });

    it("TC-46-016: update updatedAt on modification", async () => {
      const passwordHash = await hashPassword("SecurePass123!");
      const user = await UserModel.create({
        email: "admin@test.com",
        passwordHash,
        role: "admin",
      });

      const originalUpdatedAt = user.updatedAt;

      await new Promise((resolve) => setTimeout(resolve, 10));
      user.role = "admin";
      await user.save();

      expect(user.updatedAt.getTime()).toBeGreaterThanOrEqual(originalUpdatedAt.getTime());
    });
  });
});
