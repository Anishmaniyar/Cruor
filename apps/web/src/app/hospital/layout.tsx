"use client";

import { usePathname } from "next/navigation";
import HospitalSidebar from "@/components/hospital/HospitalSidebar";
import ProtectedRoute from "@/components/auth/ProtectedRoute";

export default function HospitalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isAuthPage =
    pathname === "/hospital/login" || pathname === "/hospital/register";

  if (isAuthPage) {
    return <>{children}</>;
  }

  return (
    <ProtectedRoute userType="hospital" loginHref="/hospital/login">
      <main className="app-shell">
        <HospitalSidebar />
        <section className="app-shell__main min-w-0">{children}</section>
      </main>
    </ProtectedRoute>
  );
}
