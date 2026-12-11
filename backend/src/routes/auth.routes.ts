import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { UserModel } from "../models/user.model";
import { comparePassword } from "../utils/password-hash";
import { AppError, ErrorCodes } from "../errors/AppError";
import { originValidation } from "../middleware/origin-validation";
import { requireAuth, generateAbsoluteExpiresAt } from "../middleware/auth.middleware";
import { generateCsrfToken } from "../middleware/csrf.middleware";
import { getCookieOptions } from "../config/session";
import { validateRequiredBody } from "../utils/validation";
import { loginLimiter } from "../middleware/rate-limit";

const DUMMY_PASSWORD_HASH = "$2b$12$FyrLulZcW8BASXhVC6GOfemPy9Mhmz/3ioHP1Y6ugWZIYDmdfnbuS";

const router = Router();

function normalizeEmail(email: unknown): string {
  if (typeof email !== "string") return "";
  return email.trim().toLowerCase();
}

async function loginHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const bodyCheck = validateRequiredBody(req.body);
    if (!bodyCheck.valid) {
      throw new AppError("Validation failed", 400, ErrorCodes.VALIDATION_ERROR, {
        body: bodyCheck.error!,
      });
    }

    const { email, password } = req.body as Record<string, unknown>;

    if (typeof email !== "string" || email.trim().length === 0) {
      throw new AppError("Validation failed", 400, ErrorCodes.VALIDATION_ERROR, {
        email: "Email is required",
      });
    }

    if (typeof password !== "string" || password.length === 0) {
      throw new AppError("Validation failed", 400, ErrorCodes.VALIDATION_ERROR, {
        password: "Password is required",
      });
    }

    const normalizedEmail = normalizeEmail(email);
    const user = await UserModel.findOne({ email: normalizedEmail }).select("+passwordHash");

    const hashToCompare = user?.passwordHash ?? DUMMY_PASSWORD_HASH;
    const passwordValid = await comparePassword(password, hashToCompare);

    if (!user || !passwordValid) {
      throw new AppError("Invalid credentials", 401, ErrorCodes.AUTHENTICATION_ERROR);
    }

    await new Promise<void>((resolve, reject) => {
      req.session.regenerate((err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    req.session.userId = user.id;
    req.session.absoluteExpiresAt = generateAbsoluteExpiresAt();
    req.session.csrfToken = generateCsrfToken();

    await new Promise<void>((resolve, reject) => {
      req.session.save((err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    res.status(200).json({
      user: {
        email: user.email,
        role: user.role,
      },
      csrfToken: req.session.csrfToken,
    });
  } catch (error) {
    next(error);
  }
}

async function meHandler(req: Request, res: Response): Promise<void> {
  res.status(200).json({
    user: req.user,
    csrfToken: req.session.csrfToken,
  });
}

async function logoutHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await new Promise<void>((resolve, reject) => {
      req.session.destroy((err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    const cookieOptions = getCookieOptions();
    res.clearCookie("connect.sid", {
      path: cookieOptions.path ?? "/",
      httpOnly: cookieOptions.httpOnly ?? true,
      secure: cookieOptions.secure === true,
      sameSite:
        cookieOptions.sameSite === "none"
          ? "none"
          : cookieOptions.sameSite === "lax"
            ? "lax"
            : undefined,
      expires: new Date(0),
      maxAge: 0,
    });

    res.status(200).json({ message: "Logged out successfully" });
  } catch (error) {
    next(error);
  }
}

router.post("/login", loginLimiter, originValidation, loginHandler);
router.get("/me", requireAuth, meHandler);
router.post("/logout", originValidation, logoutHandler);

export default router;
