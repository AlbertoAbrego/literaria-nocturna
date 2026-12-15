import type { Request, Response } from "express";
import { requireRole } from "../../middleware/auth.middleware";
import { AppError } from "../../errors/AppError";

function createMockReq(user: { email: string; role: string } | undefined): Request {
  return { user } as unknown as Request;
}

function createMockRes(): Response {
  return {} as Response;
}

describe("requireRole middleware", () => {
  it("TC-48-U001: accepts a user with the required role", () => {
    const req = createMockReq({ email: "admin@test.com", role: "admin" });
    const res = createMockRes();
    const next = jest.fn();

    requireRole("admin")(req, res, next);

    expect(next).toHaveBeenCalledWith();
  });

  it("TC-48-U002: rejects a user with a different role with 403", () => {
    const req = createMockReq({ email: "user@test.com", role: "member" });
    const res = createMockRes();
    const next = jest.fn();

    requireRole("admin")(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));
  });

  it("TC-48-U003: rejects a missing user with 403", () => {
    const req = createMockReq(undefined);
    const res = createMockRes();
    const next = jest.fn();

    requireRole("admin")(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));
  });

  it("TC-48-U004: error has AUTHENTICATION_ERROR code", () => {
    const req = createMockReq({ email: "user@test.com", role: "member" });
    const res = createMockRes();
    const next = jest.fn();

    requireRole("admin")(req, res, next);

    const error = next.mock.calls[0][0] as AppError;
    expect(error).toBeInstanceOf(AppError);
    expect(error.code).toBe("AUTHENTICATION_ERROR");
    expect(error.message).toBe("Forbidden");
    expect(error.statusCode).toBe(403);
  });

  it("TC-48-U005: returns a middleware function when called", () => {
    const middleware = requireRole("admin");
    expect(typeof middleware).toBe("function");
  });
});
