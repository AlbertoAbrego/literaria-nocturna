import { http } from "@/shared/api/http";
import type { AuthSession } from "@/features/auth/auth.types";

// Thin wrappers over the existing shared Axios client. The session cookie is
// sent automatically (`withCredentials`) and the CSRF header is attached by
// the centralized request interceptor, so these functions never handle
// credentials or tokens themselves.

export async function login(email: string, password: string): Promise<AuthSession> {
  const response = await http.post<AuthSession>("/auth/login", { email, password });
  return response.data;
}

export async function getMe(): Promise<AuthSession> {
  const response = await http.get<AuthSession>("/auth/me");
  return response.data;
}

export async function logout(): Promise<void> {
  await http.post("/auth/logout");
}
