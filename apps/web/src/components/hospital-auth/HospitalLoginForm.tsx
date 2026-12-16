"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { ArrowRight } from "lucide-react";

import PasswordInput from "@/components/auth/PasswordInput";

import {
  hospitalLogInSchema,
  HospitalLogInSchemaType,
} from "@/lib/validations/hospital";
import { useAuth } from "@/lib/auth-context";
import { validateForm } from "@/lib/validate-form";
import { loginHospital } from "@/services/auth.services";
import { getErrorMessage } from "@/lib/error";

export default function HospitalLoginForm() {
  const router = useRouter();
  const { login } = useAuth();

  const form = useForm<HospitalLogInSchemaType>({
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (data: HospitalLogInSchemaType) => {
    form.clearErrors();
    const parsed = validateForm(
      hospitalLogInSchema,
      data,
      form.setError,
      form.setFocus,
    );
    if (!parsed) return;

    try {
      // A failed login must surface the real API error (wrong password,
      // backend unreachable) instead of faking a session with "demo-token",
      // which is not a real JWT and makes every later request 401.
      const response = await loginHospital(parsed);

      login(
        {
          id: response.data.hospital.id,
          name: response.data.hospital.name,
          email: data.email,
        },
        "hospital",
        response.data.accessToken,
      );

      toast.success(response.data.message ?? "Hospital login successful");

      form.reset();

      router.push("/hospital/dashboard");
    } catch (error) {
      toast.error(getErrorMessage(error, "something went wrong"));
    }
  };

  const { errors, isSubmitting } = form.formState;

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="auth-form">
      <h1 className="sr-only">Sign in to the hospital portal</h1>

      <div className="auth-field">
        <label className="auth-field__label" htmlFor="hospital-login-email">
          Hospital email
        </label>
        <input
          id="hospital-login-email"
          type="email"
          className="auth-input"
          placeholder="admin@hospital.org"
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
        <label className="auth-field__label" htmlFor="hospital-login-password">
          Password
        </label>
        <PasswordInput
          id="hospital-login-password"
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
            Sign in to hospital portal <ArrowRight size={15} />
          </>
        )}
      </button>
    </form>
  );
}
