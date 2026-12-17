"use client";

import {
  Building2,
  ShieldCheck,
  Lock,
  FileText,
  type LucideIcon,
} from "lucide-react";

export type AccountSection = "profile" | "verification" | "security" | "hospital-info";

interface AccountSidebarProps {
  activeSection: AccountSection;
  onSectionChange: (section: AccountSection) => void;
}

const navItems: { id: AccountSection; label: string; icon: LucideIcon }[] = [
  { id: "profile", label: "Hospital Profile", icon: Building2 },
  { id: "verification", label: "Verification", icon: ShieldCheck },
  { id: "security", label: "Security", icon: Lock },
  { id: "hospital-info", label: "Hospital Information", icon: FileText },
];

export default function AccountSidebar({ activeSection, onSectionChange }: AccountSidebarProps) {
  return (
    <nav className="dash-panel profile-nav-panel" aria-label="Hospital account sections">
      <p className="profile-nav__eyebrow">Account</p>
      <div className="profile-nav">
        {navItems.map((item) => {
          const isActive = activeSection === item.id;
          const Icon = item.icon;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSectionChange(item.id)}
              className={`profile-nav__item ${
                isActive ? "profile-nav__item--active" : ""
              }`}
            >
              <span className="profile-nav__icon">
                <Icon size={16} />
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
