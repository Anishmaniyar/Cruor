"use client";

import {
  User,
  Heart,
  Shield,
  Bell,
  Lock,
  Info,
  Trash2,
  type LucideIcon,
} from "lucide-react";

type Section =
  | "profile"
  | "personal"
  | "medical"
  | "security"
  | "notifications"
  | "privacy"
  | "about"
  | "delete";

interface ProfileSidebarProps {
  activeSection: Section;
  onSectionChange: (section: Section) => void;
}

const navItems: { id: Section; label: string; icon: LucideIcon }[] = [
  { id: "profile", label: "Overview", icon: User },
  { id: "personal", label: "Personal Information", icon: User },
  { id: "medical", label: "Medical Information", icon: Heart },
  { id: "security", label: "Security", icon: Shield },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "privacy", label: "Privacy", icon: Lock },
  { id: "about", label: "About", icon: Info },
];

export default function ProfileSidebar({ activeSection, onSectionChange }: ProfileSidebarProps) {
  return (
    <nav className="dash-panel profile-nav-panel" aria-label="Profile sections">
      <p className="profile-nav__eyebrow">Settings</p>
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

        <div className="profile-nav__divider" />

        <button
          type="button"
          onClick={() => onSectionChange("delete")}
          className={`profile-nav__item profile-nav__item--danger ${
            activeSection === "delete" ? "profile-nav__item--active" : ""
          }`}
        >
          <span className="profile-nav__icon">
            <Trash2 size={16} />
          </span>
          <span>Delete Account</span>
        </button>
      </div>
    </nav>
  );
}
