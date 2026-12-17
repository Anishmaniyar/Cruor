import Sidebar from "@/components/dashboard/Sidebar";
import ProtectedRoute from "@/components/auth/ProtectedRoute";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProtectedRoute userType="donor" loginHref="/login">
      <main className="app-shell">
        <Sidebar />
        <section className="app-shell__main">{children}</section>
      </main>
    </ProtectedRoute>
  );
}
