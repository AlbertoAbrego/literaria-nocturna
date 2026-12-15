import request from "supertest";
import app from "../../app";
import { UserModel } from "../../models/user.model";
import { hashPassword } from "../../utils/password-hash";

const VALID_ORIGIN = "http://localhost:5173";

export interface AuthSession {
  cookie: string;
  csrfToken: string;
}

export async function createAdminUser(
  email = "admin@test.com",
  password = "SecurePass123!",
): Promise<{ email: string; password: string }> {
  const passwordHash = await hashPassword(password);
  await UserModel.create({ email, passwordHash, role: "admin" });
  return { email, password };
}

export async function loginAdmin(
  email = "admin@test.com",
  password = "SecurePass123!",
): Promise<AuthSession> {
  const loginRes = await request(app)
    .post("/api/auth/login")
    .set("Origin", VALID_ORIGIN)
    .send({ email, password });

  if (loginRes.status !== 200) {
    throw new Error(`Login failed: ${loginRes.status} ${JSON.stringify(loginRes.body)}`);
  }

  const cookie = extractSessionCookie(loginRes);
  const csrfToken = loginRes.body.csrfToken as string;

  return { cookie, csrfToken };
}

export function extractSessionCookie(res: request.Response): string {
  const setCookie = res.headers["set-cookie"];
  if (!setCookie) throw new Error("No set-cookie header in response");
  const cookies = Array.isArray(setCookie) ? setCookie : [setCookie];
  const sessionCookie = cookies.find((c) => c.startsWith("connect.sid="));
  if (!sessionCookie) throw new Error("No connect.sid cookie found");
  return sessionCookie.split(";")[0];
}
