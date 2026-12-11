import type { Request, Response, NextFunction } from "express";
import { AppError, ErrorCodes } from "../errors/AppError";

function getAllowedOrigins(): string[] {
  const raw = process.env.CORS_ORIGIN;
  if (!raw) return ["http://localhost:5173"];
  return raw
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
}

export function originValidation(req: Request, _res: Response, next: NextFunction): void {
  const origin = req.headers.origin;
  const allowedOrigins = getAllowedOrigins();

  if (!origin) {
    return next(new AppError("Forbidden", 403, ErrorCodes.AUTHENTICATION_ERROR));
  }

  if (!allowedOrigins.includes(origin)) {
    return next(new AppError("Forbidden", 403, ErrorCodes.AUTHENTICATION_ERROR));
  }

  next();
}
