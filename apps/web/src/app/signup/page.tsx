import type { Metadata } from "next";
import AuthShell from "@/components/auth/AuthShell";
import SignUpForm from "@/components/auth/SignupForm";

export const metadata: Metadata = {
  title: "Create donor account",
};

export default function SignupPage() {
  return (
    <AuthShell variant="donor" mode="signup">
      <SignUpForm />
    </AuthShell>
  );
}
