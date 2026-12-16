"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { ArrowRight } from "lucide-react";

import PasswordInput from "./PasswordInput";

import { LogInSchema, LogInSchemaType } from "@/lib/validations/auth";
import { useAuth } from "@/lib/auth-context";
import { validateForm } from "@/lib/validate-form";

import { loginUser } from "@/services/auth.services";
import { getErrorMessage } from "@/lib/error";

export default function LogInForm() {
  const router = useRouter();
  const { login } = useAuth();

  const form = useForm<LogInSchemaType>({
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (data: LogInSchemaType) => {
    form.clearErrors();
    const parsed = validateForm(LogInSchema, data, form.setError, form.setFocus);
    if (!parsed) return;

    try {
      // A failed login must surface the real API error (wrong password,
      // backend unreachable) instead of faking a session with "demo-token",
      // which is not a real JWT and makes every later request 401.
      const response = await loginUser(parsed);

      login(
        {
          id: response.data.user.id,
          name: response.data.user.name,
          email: response.data.user.email,
        },
        "donor",
        response.data.accessToken,
      );

      toast.success("Login successful");

      form.reset();

      router.push("/dashboard");
    } catch (error) {
      toast.error(getErrorMessage(error, "something went wrong"));
    }
  };

  const { errors, isSubmitting } = form.formState;

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="auth-form">
      <h1 className="sr-only">Sign in to your donor account</h1>

      <div className="auth-field">
        <label className="auth-field__label" htmlFor="donor-login-email">
          Email
        </label>
        <input
          id="donor-login-email"
          type="email"
          className="auth-input"
          placeholder="you@example.com"
          autoComplete="email"
          aria-invalid={errors.email ? true : undefined}
          {...form.register("email")}
        />
        {errors.email && (
          <p className="auth-field__error" role="alert">
            {errors.email.message}
          </p>
        )}
      </div>

      <div className="auth-field">
        <label className="auth-field__label" htmlFor="donor-login-password">
          Password
        </label>
        <PasswordInput
          id="donor-login-password"
          placeholder="Enter your password"
          autoComplete="current-password"
          aria-invalid={errors.password ? true : undefined}
          {...form.register("password")}
        />
        {errors.password && (
          <p className="auth-field__error" role="alert">
            {errors.password.message}
          </p>
        )}
      </div>

      <button type="submit" className="auth-submit" disabled={isSubmitting}>
        {isSubmitting ? (
          "Signing in…"
        ) : (
          <>
            Sign in <ArrowRight size={15} />
          </>
        )}
      </button>
    </form>
  );
}
