"use client";

import {
  Droplets,
  Mail,
  Phone,
  User,
  Users,
  CalendarDays,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCurrentUser } from "@/lib/use-current-user";
import { parseDateOnly } from "@/lib/date-utils";

function formatDate(value: string | null): string {
  if (!value) return "—";
  // parseDateOnly keeps the calendar day stable across timezones.
  const date = parseDateOnly(value);
  if (!date) return value;
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export default function PersonalInformation() {
  const { user, loading } = useCurrentUser();

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!user) return null;

  const rows = [
    { label: "Full Name", value: user.name, icon: <User size={15} /> },
    { label: "Email", value: user.email, icon: <Mail size={15} /> },
    { label: "Phone Number", value: user.phoneNo ?? "—", icon: <Phone size={15} /> },
    {
      label: "Gender",
      value: user.gender
        ? user.gender.charAt(0).toUpperCase() + user.gender.slice(1)
        : "—",
      icon: <Users size={15} />,
    },
    {
      label: "Date of Birth",
      value: formatDate(user.dateOfBirth),
      icon: <CalendarDays size={15} />,
    },
    {
      label: "Blood Group",
      value: user.bloodGroup ?? "—",
      icon: <Droplets size={15} />,
    },
  ];

  return (
    <div className="dash-panel profile-card">
      <div className="dash-panel__head">
        <span className="dash-panel__title">Personal information</span>
        <Button
          variant="secondary"
          size="sm"
          disabled
          title="Profile update endpoint is not implemented on the backend yet"
        >
          Edit
        </Button>
      </div>

      <div className="profile-details">
        {rows.map((row) => (
          <div key={row.label} className="profile-detail">
            <span className="profile-detail__icon">{row.icon}</span>
            <div className="profile-detail__main">
              <p className="profile-detail__label">{row.label}</p>
              <p className="profile-detail__value">{row.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="profile-card__foot">
        <p className="profile-card__note">
          Your account details as registered with Cruor.
        </p>
      </div>
    </div>
  );
}
