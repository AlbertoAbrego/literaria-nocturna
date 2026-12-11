process.env.AUTH_LOGIN_RATE_LIMIT_MAX = "10000";
process.env.AUTH_LOGIN_RATE_LIMIT_WINDOW_MS = "900000";
process.env.RATE_LIMIT_MAX = "10000";
process.env.RATE_LIMIT_WINDOW_MS = "900000";
process.env.SESSION_SECRET = process.env.SESSION_SECRET || "test-session-secret-for-jest";
process.env.CORS_ORIGIN = process.env.CORS_ORIGIN || "http://localhost:5173";
