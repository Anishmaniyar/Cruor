"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { ArrowRight, ChevronDown } from "lucide-react";

import PasswordInput from "./PasswordInput";

import {
  BLOOD_GROUPS,
  signUpSchema,
  SignUpSchemaType,
} from "@/lib/validations/auth";
import { useAuth } from "@/lib/auth-context";
import { validateForm } from "@/lib/validate-form";
import { registerUser } from "@/services/auth.services";
import { getErrorMessage } from "@/lib/error";

export default function SignupForm() {
  const router = useRouter();
  const { signup } = useAuth();

  const form = useForm<SignUpSchemaType>({
    defaultValues: {
      name: "",
      email: "",
      phoneNo: "",
      password: "",
      gender: "male",
      bloodGroup: undefined,
    },
  });

  const onSubmit = async (data: SignUpSchemaType) => {
    form.clearErrors();
    const parsed = validateForm(signUpSchema, data, form.setError, form.setFocus);
    if (!parsed) return;

    try {
      // A failed signup must surface the real API error (email already
      // registered, weak password, backend unreachable) instead of faking a
      // session with "demo-token", which is not a real JWT and makes every
      // later request 401.
      const response = await registerUser(parsed);

      signup(
        {
          id: response.data.user.id,
          name: response.data.user.name,
          email: response.data.user.email,
        },
        "donor",
        response.data.accessToken,
      );

      toast.success("Account created successfully");

      form.reset();

      router.push("/dashboard");
    } catch (error) {
      toast.error(getErrorMessage(error, "something went wrong"));
    }
  };

  const { errors, isSubmitting } = form.formState;

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="auth-form">
      <h1 className="sr-only">Create your donor account</h1>

      <div className="auth-field">
        <label className="auth-field__label" htmlFor="donor-signup-name">
          Full name
        </label>
        <input
          id="donor-signup-name"
          className="auth-input"
          placeholder="Your name"
          autoComplete="name"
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
        <label className="auth-field__label" htmlFor="donor-signup-email">
          Email
        </label>
        <input
          id="donor-signup-email"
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
        <label className="auth-field__label" htmlFor="donor-signup-password">
          Password
          <span className="auth-field__label-note">6–20 characters</span>
        </label>
        <PasswordInput
          id="donor-signup-password"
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

      <div className="auth-form__row">
        <div className="auth-field">
          <label className="auth-field__label" htmlFor="donor-signup-phone">
            Phone number
          </label>
          <input
            id="donor-signup-phone"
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
          <label className="auth-field__label" htmlFor="donor-signup-dob">
            Date of birth
          </label>
          <input
            id="donor-signup-dob"
            type="date"
            className="auth-input"
            aria-invalid={errors.dateOfBirth ? true : undefined}
            {...form.register("dateOfBirth")}
          />
          {errors.dateOfBirth && (
            <p className="auth-field__error" role="alert">
              {errors.dateOfBirth.message}
            </p>
          )}
        </div>
      </div>

      <div className="auth-form__row">
        <div className="auth-field">
          <label className="auth-field__label" htmlFor="donor-signup-blood">
            Blood group
          </label>
          <div className="auth-select-wrap">
            <select
              id="donor-signup-blood"
              className="auth-input auth-select"
              aria-invalid={errors.bloodGroup ? true : undefined}
              {...form.register("bloodGroup")}
            >
              <option value="">Select group</option>
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
            <ChevronDown size={14} className="auth-select__icon" />
          </div>
          {errors.bloodGroup && (
            <p className="auth-field__error" role="alert">
              {errors.bloodGroup.message}
            </p>
          )}
        </div>

        <div className="auth-field">
          <label className="auth-field__label" htmlFor="donor-signup-gender">
            Gender
          </label>
          <div className="auth-select-wrap">
            <select
              id="donor-signup-gender"
              className="auth-input auth-select"
              {...form.register("gender")}
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
            <ChevronDown size={14} className="auth-select__icon" />
          </div>
          {errors.gender && (
            <p className="auth-field__error" role="alert">
              {errors.gender.message}
            </p>
          )}
        </div>
      </div>

      <button type="submit" className="auth-submit" disabled={isSubmitting}>
        {isSubmitting ? (
          "Creating account…"
        ) : (
          <>
            Create donor account <ArrowRight size={15} />
          </>
        )}
      </button>
    </form>
  );
}
