import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll } from "vitest";
import { resetBookDb } from "./handlers/books";
import { resetTestAuth } from "./handlers/auth";
import { setCsrfToken } from "@/shared/api/csrf";
import { setForbiddenHandler, setUnauthorizedHandler } from "@/shared/api/auth-events";
import { server } from "./server";

beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  resetBookDb();
  // Authentication state lives in module scope (CSRF store + event handlers
  // registered by AuthProvider); reset it so tests cannot leak into each
  // other. AuthProvider unregisters its handlers on unmount, which cleanup()
  // above triggers, but the explicit calls guard against render-less tests.
  resetTestAuth();
  setCsrfToken(null);
  setUnauthorizedHandler(null);
  setForbiddenHandler(null);
});

afterAll(() => {
  server.close();
});
