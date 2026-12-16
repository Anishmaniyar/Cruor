import type { Metadata } from "next";
import AuthShell from "@/components/auth/AuthShell";
import HospitalRegisterForm from "@/components/hospital-auth/HospitalRegisterForm";

export const metadata: Metadata = {
  title: "Register hospital",
};

export default function HospitalRegisterPage() {
  return (
    <AuthShell variant="hospital" mode="signup">
      <HospitalRegisterForm />
    </AuthShell>
  );
}
