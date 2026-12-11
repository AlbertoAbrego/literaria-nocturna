import "express-session";

declare module "express-session" {
  interface SessionData {
    userId?: string;
    absoluteExpiresAt?: number;
    csrfToken?: string;
  }
}

declare global {
  namespace Express {
    interface Request {
      user?: {
        email: string;
        role: string;
      };
    }
  }
}
