"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { ArrowRight } from "lucide-react";

import PasswordInput from "@/components/auth/PasswordInput";

import {
  hospitalSignUpSchema,
  HospitalSignUpSchemaType,
} from "@/lib/validations/hospital";
import { useAuth } from "@/lib/auth-context";
import { validateForm } from "@/lib/validate-form";
import { registerHospital } from "@/services/auth.services";
import { getErrorMessage } from "@/lib/error";

export default function HospitalRegisterForm() {
  const router = useRouter();
  const { signup } = useAuth();

  const form = useForm<HospitalSignUpSchemaType>({
    defaultValues: {
      name: "",
      email: "",
      password: "",
      phoneNo: "",
      registrationId: "",
    },
  });

  const onSubmit = async (data: HospitalSignUpSchemaType) => {
    form.clearErrors();
    const parsed = validateForm(
      hospitalSignUpSchema,
      data,
      form.setError,
      form.setFocus,
    );
    if (!parsed) return;

    try {
      // A failed signup must surface the real API error (duplicate email,
      // registration ID already taken, backend unreachable). It must NOT be
      // turned into a fake local session: "demo-token" is not a real JWT, so
      // every authenticated request 401s and the user is bounced to /login.
      const response = await registerHospital(parsed);

      signup(
        {
          id: response.data.hospital.id,
          name: response.data.hospital.name,
          email: response.data.hospital.email,
        },
        "hospital",
        response.data.accessToken,
      );

      toast.success("Hospital account created successfully");

      form.reset();

      router.push("/hospital/dashboard");
    } catch (error) {
      toast.error(getErrorMessage(error, "something went wrong"));
    }
  };

  const { errors, isSubmitting } = form.formState;

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="auth-form">
      <h1 className="sr-only">Register your hospital</h1>

      <div className="auth-field">
        <label className="auth-field__label" htmlFor="hospital-signup-name">
          Hospital name
        </label>
        <input
          id="hospital-signup-name"
          className="auth-input"
          placeholder="City Hospital"
          autoComplete="organization"
          aria-invalid={errors.name ? true : undefined}
          {...form.register("name")}
        />
        {errors.name && (
          <p className="auth-field__error" role="alert">
            {errors.name.message}
          </p>
        )}
      </div>

      <div className="auth-field">
        <label className="auth-field__label" htmlFor="hospital-signup-email">
          Official email
        </label>
        <input
          id="hospital-signup-email"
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

      <div className="auth-form__row">
        <div className="auth-field">
          <label className="auth-field__label" htmlFor="hospital-signup-phone">
            Phone number
          </label>
          <input
            id="hospital-signup-phone"
            type="tel"
            className="auth-input"
            placeholder="10-digit number"
            autoComplete="tel"
            aria-invalid={errors.phoneNo ? true : undefined}
            {...form.register("phoneNo")}
          />
          {errors.phoneNo && (
            <p className="auth-field__error" role="alert">
              {errors.phoneNo.message}
            </p>
          )}
        </div>

        <div className="auth-field">
          <label className="auth-field__label" htmlFor="hospital-signup-reg">
            Registration ID
          </label>
          <input
            id="hospital-signup-reg"
            className="auth-input"
            placeholder="License / reg. no."
            autoComplete="off"
            aria-invalid={errors.registrationId ? true : undefined}
            {...form.register("registrationId")}
          />
          {errors.registrationId && (
            <p className="auth-field__error" role="alert">
              {errors.registrationId.message}
            </p>
          )}
        </div>
      </div>

      <div className="auth-field">
        <label className="auth-field__label" htmlFor="hospital-signup-password">
          Password
          <span className="auth-field__label-note">6–20 characters</span>
        </label>
        <PasswordInput
          id="hospital-signup-password"
          placeholder="Create a password"
          autoComplete="new-password"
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
          "Creating hospital account…"
        ) : (
          <>
            Create hospital account <ArrowRight size={15} />
          </>
        )}
      </button>
    </form>
  );
}
