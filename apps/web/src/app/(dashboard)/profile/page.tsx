"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import ProfileSidebar from "@/components/profile/ProfileSidebar";
import ProfileOverview from "@/components/profile/ProfileOverview";
import PersonalInformation from "@/components/profile/PersonalInformation";
import MedicalInformation from "@/components/profile/MedicalInformation";
import SecuritySettings from "@/components/profile/SecuritySettings";
import NotificationSettings from "@/components/profile/NotificationSettings";
import PrivacySettings from "@/components/profile/PrivacySettings";
import AboutSection from "@/components/profile/AboutSection";
import DeleteAccountCard from "@/components/profile/DeleteAccountCard";
import { useCurrentUser } from "@/lib/use-current-user";

type Section =
  | "profile"
  | "personal"
  | "medical"
  | "security"
  | "notifications"
  | "privacy"
  | "about"
  | "delete";

const SECTION_MAP: Record<Section, React.FC> = {
  profile: ProfileOverview,
  personal: PersonalInformation,
  medical: MedicalInformation,
  security: SecuritySettings,
  notifications: NotificationSettings,
  privacy: PrivacySettings,
  about: AboutSection,
  delete: DeleteAccountCard,
};

export default function ProfilePage() {
  const [activeSection, setActiveSection] = useState<Section>("profile");
  const { user } = useCurrentUser();
  const ActiveComponent = SECTION_MAP[activeSection];

  return (
    <main className="dash-page">
      <header className="dash-head">
        <div className="dash-head__copy">
          <p className="dash-head__eyebrow">Donor account</p>
          <h1 className="dash-head__title">{user?.name ?? "Your profile"}</h1>
          <p className="dash-head__sub">
            Manage your personal details, medical information, notifications and
            security from one place.
          </p>
        </div>

        <div className="dash-head__actions">
          <Link
            href="/dashboard"
            className="dash-action dash-action--secondary"
          >
            <ArrowLeft size={14} /> Back to dashboard
          </Link>
        </div>
      </header>

      <div className="profile-layout">
        <ProfileSidebar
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
