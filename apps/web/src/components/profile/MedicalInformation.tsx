"use client";

import { Droplets } from "lucide-react";
import { useCurrentUser } from "@/lib/use-current-user";

export default function MedicalInformation() {
  const { user, loading } = useCurrentUser();

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="dash-panel profile-card">
      <div className="dash-panel__head">
        <span className="dash-panel__title">Medical information</span>
        <span className="dash-panel__meta">Donor health profile</span>
      </div>

      <div className="profile-details profile-details--single">
        <div className="profile-detail">
          <span className="profile-detail__icon">
            <Droplets size={15} />
          </span>
          <div className="profile-detail__main">
            <p className="profile-detail__label">Blood Group</p>
            <p className="profile-detail__value">{user.bloodGroup ?? "—"}</p>
          </div>
        </div>
      </div>

      <div className="dash-panel__body">
        <p className="profile-detail__label">Medical Notes</p>
        <div className="profile-info-box mt-2">
          No medical notes recorded. This section will display important health
          information provided by your healthcare professional.
        </div>
      </div>
    </div>
  );
}
