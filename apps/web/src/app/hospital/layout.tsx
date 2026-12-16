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
      <main className="min-h-screen bg-background">
        <div className="flex">
          <HospitalSidebar />

          <section className="flex-1 min-w-0">{children}</section>
        </div>
      </main>
    </ProtectedRoute>
  );
}
