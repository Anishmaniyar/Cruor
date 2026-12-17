"use client";

import { Mail, Phone, Calendar, Droplets, User, Venus } from "lucide-react";
import Image from "next/image";

import { Button } from "@/components/ui/button";

import { useCurrentUser } from "@/lib/use-current-user";
import { parseDateOnly } from "@/lib/date-utils";

function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = parseDateOnly(value);
  if (!date) return value;
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function capitalize(value: string): string {
  if (!value) return "—";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export default function ProfileOverview() {
  const { user, loading, error, refetch } = useCurrentUser();

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className="dash-panel dash-empty">
        <p className="dash-empty__title">Profile unavailable</p>
        <p className="dash-empty__desc">
          {error ?? "Failed to load your profile."}
        </p>
        <Button variant="secondary" size="sm" className="mt-4" onClick={refetch}>
          Retry
        </Button>
      </div>
    );
  }

  const details = [
    { label: "Full Name", value: user.name, icon: <User size={15} /> },
    { label: "Email", value: user.email, icon: <Mail size={15} /> },
    {
      label: "Phone Number",
      value: user.phoneNo ?? "—",
      icon: <Phone size={15} />,
    },
    {
      label: "Gender",
      value: capitalize(user.gender ?? ""),
      icon: <Venus size={15} />,
    },
    {
      label: "Date of Birth",
      value: formatDate(user.dateOfBirth),
      icon: <Calendar size={15} />,
    },
    {
      label: "Blood Group",
      value: user.bloodGroup ?? "—",
      icon: <Droplets size={15} />,
    },
  ];

  return (
    <div className="dash-panel profile-card">
      <div className="profile-card__hero">
        <div className="profile-card__avatar">
          <Image
            src="/logo1.png"
            alt="Profile"
            width={96}
            height={96}
            className="h-full w-full object-cover"
          />
        </div>

        <div className="profile-card__identity">
          <p className="profile-card__eyebrow">Donor profile</p>
          <h2 className="profile-card__name">{user.name}</h2>
          <div className="profile-card__badges">
            <span className="dash-tag dash-tag--accent">
              <Droplets size={11} />
              {user.bloodGroup ?? "Blood group not set"}
            </span>
            <span className="dash-tag">Active donor</span>
          </div>
        </div>
      </div>

      <div className="profile-details">
        {details.map((item) => (
          <div key={item.label} className="profile-detail">
            <span className="profile-detail__icon">{item.icon}</span>
            <div className="profile-detail__main">
              <p className="profile-detail__label">{item.label}</p>
              <p className="profile-detail__value">{item.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="profile-card__foot">
        <p className="profile-card__note">
          Profile updates are not available yet — the backend does not expose an
          update endpoint for donor profiles.
        </p>
        <Button
          variant="secondary"
          size="sm"
          disabled
          title="Profile update endpoint is not implemented on the backend yet"
        >
          Update profile
        </Button>
      </div>
    </div>
  );
}
