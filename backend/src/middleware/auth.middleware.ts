import type { Request, Response, NextFunction } from "express";
import { AppError, ErrorCodes } from "../errors/AppError";
import { UserModel } from "../models/user.model";
import { getSessionMaxAgeMs } from "../config/session";
import type { UserRole } from "../constants/user-roles";

function isSessionExpired(absoluteExpiresAt: number): boolean {
  return absoluteExpiresAt <= Date.now();
}

function isValidTimestamp(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const session = req.session;
    const userId = session?.userId;
    const absoluteExpiresAt = session?.absoluteExpiresAt;

    if (!userId || !isValidTimestamp(absoluteExpiresAt)) {
      throw new AppError("Unauthorized", 401, ErrorCodes.AUTHENTICATION_ERROR);
    }

    if (isSessionExpired(absoluteExpiresAt)) {
      req.session.destroy(() => {});
      throw new AppError("Unauthorized", 401, ErrorCodes.AUTHENTICATION_ERROR);
    }

    const user = await UserModel.findById(userId);
    if (!user) {
      req.session.destroy(() => {});
      throw new AppError("Unauthorized", 401, ErrorCodes.AUTHENTICATION_ERROR);
    }

    req.user = {
      email: user.email,
      role: user.role,
    };

    next();
  } catch (error) {
    next(error);
  }
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const session = req.session;
    const userId = session?.userId;
    const absoluteExpiresAt = session?.absoluteExpiresAt;

    if (!userId || !isValidTimestamp(absoluteExpiresAt)) {
      return next();
    }

    if (isSessionExpired(absoluteExpiresAt)) {
      return next();
    }

    const user = await UserModel.findById(userId);
    if (user) {
      req.user = {
        email: user.email,
        role: user.role,
      };
    }

    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(
  requiredRole: UserRole,
): (req: Request, _res: Response, next: NextFunction) => void {
  return function roleGuard(req: Request, _res: Response, next: NextFunction): void {
    if (!req.user || req.user.role !== requiredRole) {
      return next(new AppError("Forbidden", 403, ErrorCodes.AUTHENTICATION_ERROR));
    }
    next();
  };
}

export function generateAbsoluteExpiresAt(): number {
  return Date.now() + getSessionMaxAgeMs();
}
