import type { PropsWithChildren } from "react";
import { Navigate, useLocation } from "react-router";
import { useAuth } from "@/features/auth/useAuth";

// Supplementary frontend guard for administrator-only pages. The backend
// (`requireAuth`, `requireRole`, CSRF validation) remains the definitive
// security control; this only avoids rendering admin UI to anonymous visitors
// and remembers where they were headed so login can return them there.
function RequireAuth({ children }: PropsWithChildren) {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    // Session restoration has not answered yet: render nothing instead of
    // flashing the login redirect (or protected content) prematurely.
    return null;
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth/login" replace state={{ from: location }} />;
  }

  return <>{children}</>;
}

export default RequireAuth;
