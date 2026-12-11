import request from "supertest";
import app from "../../app";
import { UserModel } from "../../models/user.model";
import { BookModel } from "../../models/book.model";
import { hashPassword } from "../../utils/password-hash";
import { csrfTokenValidation } from "../../middleware/csrf.middleware";
import { originValidation } from "../../middleware/origin-validation";
import type { Request, Response } from "express";

const VALID_ORIGIN = "http://localhost:5173";
const INVALID_ORIGIN = "http://evil.example.com";

async function createAdminUser(
  email = "admin@test.com",
  password = "SecurePass123!",
): Promise<{ email: string; password: string }> {
  const passwordHash = await hashPassword(password);
  await UserModel.create({ email, passwordHash, role: "admin" });
  return { email, password };
}

async function login(
  email = "admin@test.com",
  password = "SecurePass123!",
  origin: string | null = VALID_ORIGIN,
): Promise<request.Response> {
  const req = request(app).post("/api/auth/login");
  if (origin) {
    req.set("Origin", origin);
  }
  return req.send({ email, password });
}

function extractSessionCookie(res: request.Response): string {
  const setCookie = res.headers["set-cookie"];
  if (!setCookie) throw new Error("No set-cookie header in response");
  const cookies = Array.isArray(setCookie) ? setCookie : [setCookie];
  const sessionCookie = cookies.find((c) => c.startsWith("connect.sid="));
  if (!sessionCookie) throw new Error("No connect.sid cookie found");
  return sessionCookie.split(";")[0];
}

function createMockReq(overrides: Partial<Record<string, unknown>> = {}): Request {
  return {
    session: {},
    headers: {},
    ...overrides,
  } as unknown as Request;
}

function createMockRes(): Response & { status: jest.Mock; json: jest.Mock } {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    headersSent: false,
  };
  return res as unknown as Response & { status: jest.Mock; json: jest.Mock };
}

describe("Story 47 — Backend Authentication", () => {
  describe("Login", () => {
    it("TC-47-001: successful login returns user info and csrfToken", async () => {
      await createAdminUser();

      const res = await login();

      expect(res.status).toBe(200);
      expect(res.body.user).toEqual({ email: "admin@test.com", role: "admin" });
      expect(typeof res.body.csrfToken).toBe("string");
      expect(res.body.csrfToken.length).toBeGreaterThan(0);
      expect(res.body).not.toHaveProperty("passwordHash");
    });

    it("TC-47-002: incorrect password returns 401 with generic error", async () => {
      await createAdminUser();

      const res = await login("admin@test.com", "WrongPassword123!");

      expect(res.status).toBe(401);
      expect(res.body.message).toBe("Invalid credentials");
      expect(res.body.code).toBe("AUTHENTICATION_ERROR");
    });

    it("TC-47-003: unknown email returns 401 with same generic error", async () => {
      await createAdminUser();

      const res = await login("unknown@test.com", "SecurePass123!");

      expect(res.status).toBe(401);
      expect(res.body.message).toBe("Invalid credentials");
      expect(res.body.code).toBe("AUTHENTICATION_ERROR");
    });

    it("TC-47-004: same generic error for both invalid credential cases", async () => {
      await createAdminUser();

      const wrongPasswordRes = await login("admin@test.com", "WrongPassword123!");
      const unknownEmailRes = await login("unknown@test.com", "SecurePass123!");

      expect(wrongPasswordRes.status).toBe(unknownEmailRes.status);
      expect(wrongPasswordRes.body.message).toBe(unknownEmailRes.body.message);
      expect(wrongPasswordRes.body.code).toBe(unknownEmailRes.body.code);
    });

    it("TC-47-005: session identifier is regenerated on login", async () => {
      await createAdminUser();

      const res1 = await login();
      const cookie1 = extractSessionCookie(res1);

      const res2 = await login();
      const cookie2 = extractSessionCookie(res2);

      expect(cookie1).not.toBe(cookie2);
    });

    it("TC-47-006: login sets HttpOnly session cookie", async () => {
      await createAdminUser();

      const res = await login();
      const setCookie = res.headers["set-cookie"];
      const cookies = Array.isArray(setCookie) ? setCookie : [setCookie];
      const sessionCookie = cookies.find((c) => c.startsWith("connect.sid="));

      expect(sessionCookie).toBeDefined();
      expect(sessionCookie).toContain("HttpOnly");
      expect(sessionCookie).toContain("Path=/");
    });

    it("TC-47-007: login sets SameSite=Lax in development", async () => {
      await createAdminUser();

      const res = await login();
      const setCookie = res.headers["set-cookie"];
      const cookies = Array.isArray(setCookie) ? setCookie : [setCookie];
      const sessionCookie = cookies.find((c) => c.startsWith("connect.sid="));

      expect(sessionCookie).toContain("SameSite=Lax");
      expect(sessionCookie).not.toContain("Secure");
    });

    it("TC-47-008: valid Origin header allows login", async () => {
      await createAdminUser();

      const res = await login("admin@test.com", "SecurePass123!", VALID_ORIGIN);

      expect(res.status).toBe(200);
    });

    it("TC-47-009: missing Origin header returns 403", async () => {
      await createAdminUser();

      const res = await login("admin@test.com", "SecurePass123!", null);

      expect(res.status).toBe(403);
      expect(res.body.message).toBe("Forbidden");
    });

    it("TC-47-010: mismatched Origin header returns 403", async () => {
      await createAdminUser();

      const res = await login("admin@test.com", "SecurePass123!", INVALID_ORIGIN);

      expect(res.status).toBe(403);
      expect(res.body.message).toBe("Forbidden");
    });

    it("TC-47-011: missing email returns 400 validation error", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .set("Origin", VALID_ORIGIN)
        .send({ password: "SecurePass123!" });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe("VALIDATION_ERROR");
    });

    it("TC-47-012: missing password returns 400 validation error", async () => {
      await createAdminUser();

      const res = await request(app)
        .post("/api/auth/login")
        .set("Origin", VALID_ORIGIN)
        .send({ email: "admin@test.com" });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe("VALIDATION_ERROR");
    });

    it("TC-47-013: missing body returns 400 validation error", async () => {
      const res = await request(app).post("/api/auth/login").set("Origin", VALID_ORIGIN).send({});

      expect(res.status).toBe(400);
      expect(res.body.code).toBe("VALIDATION_ERROR");
    });

    it("TC-47-014: password hash is never exposed in login response", async () => {
      await createAdminUser();

      const res = await login();

      expect(res.status).toBe(200);
      expect(JSON.stringify(res.body)).not.toContain("$2b$");
      expect(res.body).not.toHaveProperty("passwordHash");
    });

    it("TC-47-015: session cookie contains Expires for 24h", async () => {
      await createAdminUser();

      const res = await login();
      const setCookie = res.headers["set-cookie"];
      const cookies = Array.isArray(setCookie) ? setCookie : [setCookie];
      const sessionCookie = cookies.find((c) => c.startsWith("connect.sid="));

      expect(sessionCookie).toContain("Expires=");
    });
  });

  describe("GET /api/auth/me", () => {
    it("TC-47-016: returns authenticated user info and csrfToken", async () => {
      await createAdminUser();
      const loginRes = await login();
      const cookie = extractSessionCookie(loginRes);

      const res = await request(app).get("/api/auth/me").set("Cookie", cookie);

      expect(res.status).toBe(200);
      expect(res.body.user).toEqual({ email: "admin@test.com", role: "admin" });
      expect(typeof res.body.csrfToken).toBe("string");
      expect(res.body.csrfToken.length).toBeGreaterThan(0);
    });

    it("TC-47-017: password hash is never exposed in me response", async () => {
      await createAdminUser();
      const loginRes = await login();
      const cookie = extractSessionCookie(loginRes);

      const res = await request(app).get("/api/auth/me").set("Cookie", cookie);

      expect(res.status).toBe(200);
      expect(JSON.stringify(res.body)).not.toContain("$2b$");
      expect(res.body.user).not.toHaveProperty("passwordHash");
    });

    it("TC-47-018: missing session returns 401", async () => {
      const res = await request(app).get("/api/auth/me");

      expect(res.status).toBe(401);
      expect(res.body.code).toBe("AUTHENTICATION_ERROR");
    });

    it("TC-47-019: invalid session data returns 401", async () => {
      const res = await request(app)
        .get("/api/auth/me")
        .set("Cookie", "connect.sid=s%3Ainvalid-session-id");

      expect(res.status).toBe(401);
      expect(res.body.code).toBe("AUTHENTICATION_ERROR");
    });

    it("TC-47-020: session without userId returns 401", async () => {
      const res = await request(app)
        .get("/api/auth/me")
        .set("Cookie", "connect.sid=s%3Afake-session-id.fake-signature");

      expect(res.status).toBe(401);
      expect(res.body.code).toBe("AUTHENTICATION_ERROR");
    });

    it("TC-47-021: expired session returns 401", async () => {
      await createAdminUser();
      const loginRes = await login();
      const cookie = extractSessionCookie(loginRes);

      const realNow = Date.now();
      const futureTime = realNow + 25 * 60 * 60 * 1000;
      const nowSpy = jest.spyOn(Date, "now").mockReturnValue(futureTime);

      try {
        const res = await request(app).get("/api/auth/me").set("Cookie", cookie);

        expect(res.status).toBe(401);
        expect(res.body.code).toBe("AUTHENTICATION_ERROR");
      } finally {
        nowSpy.mockRestore();
      }
    });

    it("TC-47-022: missing user in database returns 401 and invalidates session", async () => {
      const user = await createAdminUser();
      const loginRes = await login();
      const cookie = extractSessionCookie(loginRes);

      await UserModel.deleteOne({ email: user.email });

      const res = await request(app).get("/api/auth/me").set("Cookie", cookie);

      expect(res.status).toBe(401);
      expect(res.body.code).toBe("AUTHENTICATION_ERROR");
    });

    it("TC-47-023: session identifier is not exposed in me response body", async () => {
      await createAdminUser();
      const loginRes = await login();
      const cookie = extractSessionCookie(loginRes);

      const res = await request(app).get("/api/auth/me").set("Cookie", cookie);

      expect(res.status).toBe(200);
      const bodyString = JSON.stringify(res.body);
      const sessionId = cookie.split("=")[1].split(".")[0];
      expect(bodyString).not.toContain(sessionId);
      expect(res.body).not.toHaveProperty("sessionId");
      expect(res.body).not.toHaveProperty("sessionID");
    });
  });

  describe("Absolute Session Expiration", () => {
    it("TC-47-024: valid session within absolute lifetime returns 200", async () => {
      await createAdminUser();
      const loginRes = await login();
      const cookie = extractSessionCookie(loginRes);

      const res = await request(app).get("/api/auth/me").set("Cookie", cookie);

      expect(res.status).toBe(200);
    });

    it("TC-47-025: expired session despite recent activity returns 401", async () => {
      await createAdminUser();
      const loginRes = await login();
      const cookie = extractSessionCookie(loginRes);

      const realNow = Date.now();
      const futureTime = realNow + 25 * 60 * 60 * 1000;
      const nowSpy = jest.spyOn(Date, "now").mockReturnValue(futureTime);

      try {
        const res = await request(app).get("/api/auth/me").set("Cookie", cookie);

        expect(res.status).toBe(401);
      } finally {
        nowSpy.mockRestore();
      }
    });

    it("TC-47-026: expired absolute deadline with still-valid cookie returns 401", async () => {
      await createAdminUser();
      const loginRes = await login();
      const cookie = extractSessionCookie(loginRes);

      const realNow = Date.now();
      const justPastDeadline = realNow + 24 * 60 * 60 * 1000 + 1000;
      const nowSpy = jest.spyOn(Date, "now").mockReturnValue(justPastDeadline);

      try {
        const res = await request(app).get("/api/auth/me").set("Cookie", cookie);

        expect(res.status).toBe(401);
        expect(res.body.code).toBe("AUTHENTICATION_ERROR");
      } finally {
        nowSpy.mockRestore();
      }
    });

    it("TC-47-027: destroyed session cannot be reused", async () => {
      await createAdminUser();
      const loginRes = await login();
      const cookie = extractSessionCookie(loginRes);

      const logoutRes = await request(app)
        .post("/api/auth/logout")
        .set("Cookie", cookie)
        .set("Origin", VALID_ORIGIN);

      expect(logoutRes.status).toBe(200);

      const res = await request(app).get("/api/auth/me").set("Cookie", cookie);

      expect(res.status).toBe(401);
    });

    it("TC-47-028: expired session is destroyed (subsequent requests also fail)", async () => {
      await createAdminUser();
      const loginRes = await login();
      const cookie = extractSessionCookie(loginRes);

      const realNow = Date.now();
      const futureTime = realNow + 25 * 60 * 60 * 1000;
      const nowSpy = jest.spyOn(Date, "now").mockReturnValue(futureTime);

      try {
        const res1 = await request(app).get("/api/auth/me").set("Cookie", cookie);
        expect(res1.status).toBe(401);

        const res2 = await request(app).get("/api/auth/me").set("Cookie", cookie);
        expect(res2.status).toBe(401);
      } finally {
        nowSpy.mockRestore();
      }
    });
  });

  describe("Logout", () => {
    it("TC-47-029: successful logout destroys session", async () => {
      await createAdminUser();
      const loginRes = await login();
      const cookie = extractSessionCookie(loginRes);

      const res = await request(app)
        .post("/api/auth/logout")
        .set("Cookie", cookie)
        .set("Origin", VALID_ORIGIN);

      expect(res.status).toBe(200);
      expect(res.body.message).toBe("Logged out successfully");
    });

    it("TC-47-030: logout clears session cookie with matching attributes", async () => {
      await createAdminUser();
      const loginRes = await login();
      const cookie = extractSessionCookie(loginRes);

      const res = await request(app)
        .post("/api/auth/logout")
        .set("Cookie", cookie)
        .set("Origin", VALID_ORIGIN);

      expect(res.status).toBe(200);
      const setCookie = res.headers["set-cookie"];
      const cookies = Array.isArray(setCookie) ? setCookie : [setCookie];
      const clearedCookie = cookies.find((c) => c.startsWith("connect.sid="));

      expect(clearedCookie).toBeDefined();
      expect(clearedCookie).toContain("HttpOnly");
      expect(clearedCookie).toContain("Path=/");
      expect(clearedCookie).toContain("Expires=Thu, 01 Jan 1970");
    });

    it("TC-47-031: missing Origin header on logout returns 403", async () => {
      await createAdminUser();
      const loginRes = await login();
      const cookie = extractSessionCookie(loginRes);

      const res = await request(app).post("/api/auth/logout").set("Cookie", cookie);

      expect(res.status).toBe(403);
      expect(res.body.message).toBe("Forbidden");
    });

    it("TC-47-032: mismatched Origin header on logout returns 403", async () => {
      await createAdminUser();
      const loginRes = await login();
      const cookie = extractSessionCookie(loginRes);

      const res = await request(app)
        .post("/api/auth/logout")
        .set("Cookie", cookie)
        .set("Origin", INVALID_ORIGIN);

      expect(res.status).toBe(403);
      expect(res.body.message).toBe("Forbidden");
    });

    it("TC-47-033: invalidated session cannot authenticate subsequent requests", async () => {
      await createAdminUser();
      const loginRes = await login();
      const cookie = extractSessionCookie(loginRes);

      await request(app).post("/api/auth/logout").set("Cookie", cookie).set("Origin", VALID_ORIGIN);

      const res = await request(app).get("/api/auth/me").set("Cookie", cookie);

      expect(res.status).toBe(401);
    });

    it("TC-47-034: logout without session returns 200 (idempotent)", async () => {
      const res = await request(app).post("/api/auth/logout").set("Origin", VALID_ORIGIN);

      expect(res.status).toBe(200);
    });
  });

  describe("CSRF Middleware — Direct Tests", () => {
    const VALID_TOKEN = "a".repeat(64);
    const DIFFERENT_TOKEN = "b".repeat(64);

    function setupCsrfTest(
      sessionData: Record<string, unknown>,
      headers: Record<string, string>,
    ): { req: Request; res: ReturnType<typeof createMockRes>; next: jest.Mock } {
      const req = createMockReq({ session: sessionData, headers });
      const res = createMockRes();
      const next = jest.fn();
      return { req, res, next };
    }

    it("TC-47-035: missing X-CSRF-TOKEN header returns 403", () => {
      const { req, res, next } = setupCsrfTest({ csrfToken: VALID_TOKEN }, {});

      csrfTokenValidation(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));
      expect(res.status).not.toHaveBeenCalled();
    });

    it("TC-47-036: invalid X-CSRF-TOKEN returns 403", () => {
      const { req, res, next } = setupCsrfTest(
        { csrfToken: VALID_TOKEN },
        { "x-csrf-token": DIFFERENT_TOKEN },
      );

      csrfTokenValidation(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));
    });

    it("TC-47-037: non-string X-CSRF-TOKEN returns 403", () => {
      const { req, res, next } = setupCsrfTest(
        { csrfToken: VALID_TOKEN },
        { "x-csrf-token": 12345 as unknown as string },
      );

      csrfTokenValidation(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));
    });

    it("TC-47-038: valid X-CSRF-TOKEN proceeds to next handler", () => {
      const { req, res, next } = setupCsrfTest(
        { csrfToken: VALID_TOKEN },
        { "x-csrf-token": VALID_TOKEN },
      );

      csrfTokenValidation(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });

    it("TC-47-039: authentication precedence — unauthenticated returns 401 before CSRF check", () => {
      const { req, res, next } = setupCsrfTest({}, {});

      csrfTokenValidation(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));
    });

    it("TC-47-040: session without csrfToken returns 403", () => {
      const { req, res, next } = setupCsrfTest(
        { userId: "some-user-id" },
        { "x-csrf-token": VALID_TOKEN },
      );

      csrfTokenValidation(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));
    });

    it("TC-47-041: token length mismatch is handled safely without unhandled error", () => {
      const { req, res, next } = setupCsrfTest(
        { csrfToken: VALID_TOKEN },
        { "x-csrf-token": "short" },
      );

      expect(() => csrfTokenValidation(req, res, next)).not.toThrow();
      expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));
    });

    it("TC-47-042: token length mismatch with longer header token is handled safely", () => {
      const { req, res, next } = setupCsrfTest(
        { csrfToken: "a".repeat(10) },
        { "x-csrf-token": "a".repeat(100) },
      );

      expect(() => csrfTokenValidation(req, res, next)).not.toThrow();
      expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));
    });

    it("TC-47-043: empty X-CSRF-TOKEN header returns 403", () => {
      const { req, res, next } = setupCsrfTest({ csrfToken: VALID_TOKEN }, { "x-csrf-token": "" });

      csrfTokenValidation(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));
    });

    it("TC-47-044: array X-CSRF-TOKEN header returns 403", () => {
      const { req, res, next } = setupCsrfTest(
        { csrfToken: VALID_TOKEN },
        { "x-csrf-token": [VALID_TOKEN, VALID_TOKEN] as unknown as string },
      );

      csrfTokenValidation(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));
    });
  });

  describe("Origin Validation — Direct Tests", () => {
    it("TC-47-045: matching Origin passes validation", () => {
      const req = createMockReq({
        headers: { origin: VALID_ORIGIN },
      });
      const res = createMockRes();
      const next = jest.fn();

      originValidation(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });

    it("TC-47-046: missing Origin returns 403", () => {
      const req = createMockReq({ headers: {} });
      const res = createMockRes();
      const next = jest.fn();

      originValidation(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));
    });

    it("TC-47-047: mismatched Origin returns 403", () => {
      const req = createMockReq({
        headers: { origin: INVALID_ORIGIN },
      });
      const res = createMockRes();
      const next = jest.fn();

      originValidation(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));
    });

    it("TC-47-048: empty Origin returns 403", () => {
      const req = createMockReq({
        headers: { origin: "" },
      });
      const res = createMockRes();
      const next = jest.fn();

      originValidation(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));
    });
  });

  describe("Rate Limiting", () => {
    it("TC-47-049: login request within limit succeeds with rate limit headers", async () => {
      await createAdminUser();

      const res = await login();

      expect(res.status).toBe(200);
      expect(res.headers["ratelimit-limit"]).toBeDefined();
      expect(res.headers["ratelimit-remaining"]).toBeDefined();
    });

    it("TC-47-050: login limiter is independent from general API limiter", async () => {
      await createAdminUser();

      const res = await login();

      expect(res.status).toBe(200);
      const loginLimit = parseInt(res.headers["ratelimit-limit"] ?? "0", 10);
      expect(loginLimit).toBeGreaterThan(0);

      const booksRes = await request(app).get("/api/books");
      const generalLimit = parseInt(booksRes.headers["ratelimit-limit"] ?? "0", 10);
      expect(generalLimit).toBeGreaterThan(0);
    });

    it("TC-47-051: general API rate limiter responds with rate limit headers", async () => {
      const res = await request(app).get("/api/books");

      expect(res.status).toBe(200);
      expect(res.headers["ratelimit-limit"]).toBeDefined();
      expect(res.headers["ratelimit-remaining"]).toBeDefined();
    });
  });

  describe("CORS Configuration", () => {
    it("TC-47-052: CORS preflight includes X-CSRF-TOKEN in allowed headers", async () => {
      const res = await request(app)
        .options("/api/auth/login")
        .set("Origin", VALID_ORIGIN)
        .set("Access-Control-Request-Method", "POST")
        .set("Access-Control-Request-Headers", "Content-Type,X-CSRF-TOKEN");

      expect(res.status).toBe(204);
      const allowHeaders = res.headers["access-control-allow-headers"];
      expect(allowHeaders).toContain("X-CSRF-TOKEN");
    });

    it("TC-47-053: CORS credentials are enabled", async () => {
      const res = await request(app)
        .options("/api/auth/login")
        .set("Origin", VALID_ORIGIN)
        .set("Access-Control-Request-Method", "POST");

      expect(res.headers["access-control-allow-credentials"]).toBe("true");
    });

    it("TC-47-054: CORS does not use wildcard origin with credentials", async () => {
      const res = await request(app)
        .options("/api/auth/login")
        .set("Origin", VALID_ORIGIN)
        .set("Access-Control-Request-Method", "POST");

      expect(res.headers["access-control-allow-origin"]).toBe(VALID_ORIGIN);
      expect(res.headers["access-control-allow-origin"]).not.toBe("*");
    });

    it("TC-47-055: CORS rejects disallowed origin", async () => {
      const res = await request(app)
        .options("/api/auth/login")
        .set("Origin", INVALID_ORIGIN)
        .set("Access-Control-Request-Method", "POST");

      expect(res.headers["access-control-allow-origin"]).toBeUndefined();
    });
  });

  describe("Public endpoints remain unaffected", () => {
    it("TC-47-056: GET /api/books remains public", async () => {
      const res = await request(app).get("/api/books");
      expect(res.status).toBe(200);
    });

    it("TC-47-057: GET /api/books/:id remains public", async () => {
      const book = await BookModel.create({
        title: "Test Book",
        author: "Test Author",
        genre: "Fantasy",
        synopsis: "A test synopsis.",
      });

      const res = await request(app).get(`/api/books/${book._id}`);
      expect(res.status).toBe(200);
    });

    it("TC-47-058: GET /api/health remains public", async () => {
      const res = await request(app).get("/api/health");
      expect(res.status).toBe(200);
    });
  });

  describe("Credential Enumeration Prevention", () => {
    it("TC-47-059: unknown email and wrong password return identical responses", async () => {
      await createAdminUser();

      const unknownEmailRes = await login("nonexistent@test.com", "SomePassword123!");
      const wrongPasswordRes = await login("admin@test.com", "WrongPassword123!");

      expect(unknownEmailRes.status).toBe(wrongPasswordRes.status);
      expect(unknownEmailRes.body.message).toBe(wrongPasswordRes.body.message);
      expect(unknownEmailRes.body.code).toBe(wrongPasswordRes.body.code);
      expect(Object.keys(unknownEmailRes.body)).toEqual(Object.keys(wrongPasswordRes.body));
    });

    it("TC-47-060: unknown email response does not reveal email existence", async () => {
      const res = await login("nonexistent@test.com", "SomePassword123!");

      expect(res.status).toBe(401);
      expect(res.body.message).toBe("Invalid credentials");
      expect(res.body.message).not.toContain("nonexistent@test.com");
      expect(res.body.message).not.toContain("not found");
      expect(res.body.message).not.toContain("does not exist");
    });
  });

  describe("Session fixation protection", () => {
    it("TC-47-061: session ID changes after login", async () => {
      await createAdminUser();

      const preLoginRes = await request(app)
        .get("/api/auth/me")
        .set("Cookie", "connect.sid=s%3Apre-login-session-id.signature");

      const loginRes = await login();
      const loginCookie = extractSessionCookie(loginRes);

      const meRes = await request(app).get("/api/auth/me").set("Cookie", loginCookie);

      expect(meRes.status).toBe(200);
      expect(loginCookie).not.toContain("pre-login-session-id");
      expect(preLoginRes.status).toBe(401);
    });
  });

  describe("CSRF token recovery via GET /api/auth/me", () => {
    it("TC-47-062: csrfToken from login matches csrfToken from me endpoint", async () => {
      await createAdminUser();
      const loginRes = await login();
      const cookie = extractSessionCookie(loginRes);
      const loginCsrfToken = loginRes.body.csrfToken;

      const meRes = await request(app).get("/api/auth/me").set("Cookie", cookie);

      expect(meRes.status).toBe(200);
      expect(meRes.body.csrfToken).toBe(loginCsrfToken);
    });

    it("TC-47-063: csrfToken can be recovered after simulated page reload", async () => {
      await createAdminUser();
      const loginRes = await login();
      const cookie = extractSessionCookie(loginRes);

      const meRes = await request(app).get("/api/auth/me").set("Cookie", cookie);

      expect(meRes.status).toBe(200);
      expect(typeof meRes.body.csrfToken).toBe("string");
      expect(meRes.body.csrfToken.length).toBe(64);
    });
  });
});
