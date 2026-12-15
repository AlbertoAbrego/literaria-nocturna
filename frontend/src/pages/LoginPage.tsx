import { Navigate, useLocation } from "react-router";
import LoginForm from "@/features/auth/LoginForm";
import { useAuth } from "@/features/auth/useAuth";
import { resolvePostLoginDestination } from "@/features/auth/loginValidation";
import type { FromLocation } from "@/features/auth/auth.types";
import PageContainer from "@/shared/components/layout/PageContainer";

function LoginPage() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (!isLoading && isAuthenticated) {
    // Same destination LoginForm uses after a successful submit: when the
    // session flips to authenticated both navigations fire in one commit,
    // and they must not fight over the final URL (Story 49).
    const destination = resolvePostLoginDestination(location.state as FromLocation | null);
    return <Navigate to={destination} replace />;
  }

  return (
    <PageContainer>
      <header className="mb-8">
        <h1 className="font-heading text-3xl text-parchment">Administrator Login</h1>
      </header>
      <LoginForm />
    </PageContainer>
  );
}

export default LoginPage;
