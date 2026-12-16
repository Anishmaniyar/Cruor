import type { Metadata } from "next";
import AuthShell from "@/components/auth/AuthShell";
import LogInForm from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Sign in",
};

export default function LoginPage() {
  return (
    <AuthShell variant="donor" mode="signin">
      <LogInForm />
    </AuthShell>
  );
}
