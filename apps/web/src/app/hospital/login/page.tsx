import type { Metadata } from "next";
import AuthShell from "@/components/auth/AuthShell";
import HospitalLoginForm from "@/components/hospital-auth/HospitalLoginForm";

export const metadata: Metadata = {
  title: "Hospital sign in",
};

export default function HospitalLoginPage() {
  return (
    <AuthShell variant="hospital" mode="signin">
      <HospitalLoginForm />
    </AuthShell>
  );
}
