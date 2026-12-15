import { useState } from "react";
import { NavLink, useNavigate } from "react-router";
import { useAuth } from "@/features/auth/useAuth";
import Button from "@/shared/components/ui/Button";

function Navbar() {
  const { user, isAuthenticated, logout, isLoggingOut } = useAuth();
  const navigate = useNavigate();
  const [logoutError, setLogoutError] = useState<string | null>(null);

  async function handleLogout() {
    setLogoutError(null);
    try {
      await logout();
      navigate("/books", { replace: true });
    } catch {
      // The backend session was not confirmed as terminated: keep the
      // authenticated state and surface the failure instead of pretending.
      setLogoutError("Logout failed. Please try again.");
    }
  }

  return (
    <header className="h-16 border-b border-graphite bg-midnight">
      <nav className="mx-auto flex h-full w-full max-w-[1200px] items-center gap-6 px-4 sm:px-6">
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            isActive
              ? "font-medium text-parchment"
              : "text-ash transition-colors duration-200 hover:text-fog"
          }
        >
          Home
        </NavLink>
        <NavLink
          to="/books"
          className={({ isActive }) =>
            isActive
              ? "font-medium text-parchment"
              : "text-ash transition-colors duration-200 hover:text-fog"
          }
        >
          Books
        </NavLink>
        <div className="ml-auto flex items-center gap-4">
          {isAuthenticated ? (
            <>
              <span className="hidden text-sm text-fog sm:inline">{user?.email}</span>
              <Button
                variant="ghost"
                onClick={handleLogout}
                disabled={isLoggingOut}
                aria-label="Log out"
              >
                {isLoggingOut ? "Logging out..." : "Logout"}
              </Button>
              {logoutError && (
                <span role="alert" className="text-sm text-error">
                  {logoutError}
                </span>
              )}
            </>
          ) : (
            <NavLink
              to="/auth/login"
              className={({ isActive }) =>
                isActive
                  ? "font-medium text-parchment"
                  : "text-ash transition-colors duration-200 hover:text-fog"
              }
            >
              Login
            </NavLink>
          )}
        </div>
      </nav>
    </header>
  );
}

export default Navbar;
