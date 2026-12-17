"use client";

import { Building2, MapPin, Phone, Mail, FileText } from "lucide-react";

import { useCurrentHospital } from "@/lib/use-current-hospital";

export default function HospitalInformation() {
  const { hospital, loading } = useCurrentHospital();

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!hospital) return null;

  const rows = [
    { label: "Hospital Name", value: hospital.name, icon: <Building2 size={15} /> },
    { label: "Email Address", value: hospital.email, icon: <Mail size={15} /> },
    { label: "Contact Number", value: hospital.phoneNo ?? "—", icon: <Phone size={15} /> },
    { label: "Hospital Address", value: hospital.address ?? "—", icon: <MapPin size={15} /> },
    { label: "Registration ID", value: hospital.registrationId, icon: <FileText size={15} /> },
  ];

  return (
    <div className="dash-panel profile-card">
      <div className="dash-panel__head">
        <span className="dash-panel__title">Hospital information</span>
        <span className="dash-panel__meta">Stored registration details</span>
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
          Contact the Cruor administrator if any registration detail needs to be
          corrected.
        </p>
      </div>
    </div>
  );
}
