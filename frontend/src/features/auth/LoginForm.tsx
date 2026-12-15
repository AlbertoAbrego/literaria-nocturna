import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuth } from "@/features/auth/useAuth";
import {
  INITIAL_LOGIN_FORM_VALUES,
  resolvePostLoginDestination,
  toLoginErrorMessage,
  validateLoginForm,
} from "@/features/auth/loginValidation";
import type { FromLocation, LoginFormField, LoginFormErrors } from "@/features/auth/auth.types";
import Button from "@/shared/components/ui/Button";
import ErrorAlert from "@/shared/components/ui/ErrorAlert";
import FormField from "@/shared/components/ui/FormField";
import Input from "@/shared/components/ui/Input";

function LoginForm() {
  const { login, isLoggingIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [values, setValues] = useState(INITIAL_LOGIN_FORM_VALUES);
  const [fieldErrors, setFieldErrors] = useState<LoginFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  function handleChange(field: LoginFormField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const errors = validateLoginForm(values);
    setFieldErrors(errors);
    setFormError(null);

    if (Object.keys(errors).length > 0) {
      return;
    }

    try {
      await login(values.email.trim(), values.password);

      const destination = resolvePostLoginDestination(location.state as FromLocation | null);
      navigate(destination, { replace: true });
    } catch (error) {
      setFormError(toLoginErrorMessage(error));
    }
  }

  return (
    <div className="mx-auto max-w-sm">
      <Link
        to="/books"
        className="mb-6 inline-block px-3 py-2 text-sm text-fog transition-colors duration-200 hover:bg-midnight hover:text-parchment"
      >
        &larr; Back to catalog
      </Link>

      <form noValidate onSubmit={handleSubmit} className="space-y-6">
        {formError && <ErrorAlert message={formError} />}

        <FormField
          id="email"
          label="Email"
          error={fieldErrors.email}
          required
          disabled={isLoggingIn}
        >
          <Input
            name="email"
            type="email"
            autoComplete="email"
            value={values.email}
            onChange={(event) => handleChange("email", event.target.value)}
          />
        </FormField>

        <FormField
          id="password"
          label="Password"
          error={fieldErrors.password}
          required
          disabled={isLoggingIn}
        >
          <Input
            name="password"
            type="password"
            autoComplete="current-password"
            value={values.password}
            onChange={(event) => handleChange("password", event.target.value)}
          />
        </FormField>

        <div className="pt-2">
          <Button type="submit" disabled={isLoggingIn}>
            {isLoggingIn ? "Logging in..." : "Log in"}
          </Button>
        </div>
      </form>
    </div>
  );
}

export default LoginForm;
