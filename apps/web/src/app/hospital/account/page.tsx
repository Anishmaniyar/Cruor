"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import AccountSidebar from "@/components/hospital/account/AccountSidebar";
import ProfileInformation from "@/components/hospital/account/ProfileInformation";
import VerificationStatus from "@/components/hospital/account/VerificationStatus";
import SecuritySettings from "@/components/hospital/account/SecuritySettings";
import HospitalInformation from "@/components/hospital/account/HospitalInformation";
import type { AccountSection } from "@/components/hospital/account/AccountSidebar";
import { useCurrentHospital } from "@/lib/use-current-hospital";

const SECTION_MAP: Record<AccountSection, React.FC> = {
  profile: ProfileInformation,
  verification: () => (
    <VerificationStatus isVerified={false} rejectionReason={undefined} />
  ),
  security: SecuritySettings,
  "hospital-info": HospitalInformation,
};

export default function HospitalAccountPage() {
  const [activeSection, setActiveSection] = useState<AccountSection>("profile");
  const { hospital } = useCurrentHospital();
  const ActiveComponent = SECTION_MAP[activeSection];

  return (
    <main className="dash-page">
      <header className="dash-head">
        <div className="dash-head__copy">
          <p className="dash-head__eyebrow">Hospital account</p>
          <h1 className="dash-head__title">
            {hospital?.name ?? "Account settings"}
          </h1>
          <p className="dash-head__sub">
            Manage your hospital profile, verification, information and account
            security from one place.
          </p>
        </div>

        <div className="dash-head__actions">
          <Link
            href="/hospital/dashboard"
            className="dash-action dash-action--secondary"
          >
            <ArrowLeft size={14} /> Back to dashboard
          </Link>
        </div>
      </header>

      <div className="profile-layout">
        <AccountSidebar
          activeSection={activeSection}
          onSectionChange={setActiveSection}
        />

        <div className="profile-content">
          <ActiveComponent />
        </div>
      </div>
    </main>
  );
}
