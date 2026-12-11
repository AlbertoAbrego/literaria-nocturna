import crypto from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import { AppError, ErrorCodes } from "../errors/AppError";

const CSRF_TOKEN_LENGTH = 32;

export function generateCsrfToken(): string {
  return crypto.randomBytes(CSRF_TOKEN_LENGTH).toString("hex");
}

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");

  if (bufA.length !== bufB.length) {
    return false;
  }

  return crypto.timingSafeEqual(bufA, bufB);
}

export function csrfTokenValidation(req: Request, _res: Response, next: NextFunction): void {
  const session = req.session;
  const sessionToken = session?.csrfToken;

  if (!sessionToken || typeof sessionToken !== "string") {
    return next(new AppError("Forbidden", 403, ErrorCodes.AUTHENTICATION_ERROR));
  }

  const headerToken = req.headers["x-csrf-token"];

  if (typeof headerToken !== "string" || headerToken.length === 0) {
    return next(new AppError("Forbidden", 403, ErrorCodes.AUTHENTICATION_ERROR));
  }

  if (headerToken.length !== sessionToken.length) {
    return next(new AppError("Forbidden", 403, ErrorCodes.AUTHENTICATION_ERROR));
  }

  if (!safeCompare(headerToken, sessionToken)) {
    return next(new AppError("Forbidden", 403, ErrorCodes.AUTHENTICATION_ERROR));
  }

  next();
}
