import session from "express-session";
import MongoStore from "connect-mongo";
import mongoose from "mongoose";
import type { RequestHandler } from "express";

const DEFAULT_SESSION_MAX_AGE = 24 * 60 * 60 * 1000; // 24 hours

function getSessionMaxAge(): number {
  const raw = process.env.SESSION_MAX_AGE;
  if (!raw) return DEFAULT_SESSION_MAX_AGE;
  const parsed = parseInt(raw, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : DEFAULT_SESSION_MAX_AGE;
}

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error(
      "SESSION_SECRET environment variable is required. " +
        "Copy .env.example to .env and configure a random secret string.",
    );
  }
  return secret;
}

function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

function buildCookieOptions(): session.CookieOptions {
  return {
    httpOnly: true,
    secure: isProduction(),
    sameSite: isProduction() ? "none" : "lax",
    path: "/",
    maxAge: getSessionMaxAge(),
  };
}

let sessionHandler: RequestHandler | null = null;

export function initializeSessionMiddleware(): void {
  if (sessionHandler) return;

  const client = mongoose.connection.getClient();
  const store = MongoStore.create({ client });

  sessionHandler = session({
    secret: getSessionSecret(),
    resave: false,
    saveUninitialized: false,
    store,
    cookie: buildCookieOptions(),
  });
}

export const sessionMiddleware: RequestHandler = (req, res, next) => {
  if (!sessionHandler) {
    throw new Error(
      "Session middleware not initialized. Call initializeSessionMiddleware() after establishing the database connection.",
    );
  }
  return sessionHandler(req, res, next);
};

export function getSessionMaxAgeMs(): number {
  return getSessionMaxAge();
}

export function getCookieOptions(): session.CookieOptions {
  return buildCookieOptions();
}
