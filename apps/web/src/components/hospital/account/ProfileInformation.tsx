"use client";

import { useState } from "react";
import {
  Building2,
  Mail,
  Phone,
  MapPin,
  FileText,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

import { useCurrentHospital } from "@/lib/use-current-hospital";
import { updateHospitalProfile, type CurrentHospital } from "@/services/auth.services";
import { getErrorMessage } from "@/lib/error";

interface HospitalFormProps {
  hospital: CurrentHospital;
  onSaved: () => void;
}

function HospitalForm({ hospital, onSaved }: HospitalFormProps) {
  const [form, setForm] = useState({
    name: hospital.name,
    email: hospital.email,
    phoneNo: hospital.phoneNo ?? "",
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.name.trim() || !form.email.trim()) {
      toast.error("Name and email are required");
      return;
    }

    try {
      setSaving(true);
      await updateHospitalProfile(hospital.id, {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phoneNo: form.phoneNo.trim() || undefined,
      });

      toast.success("Hospital profile updated successfully");
      onSaved();
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to update profile"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="profile-form">
      <div className="profile-form__grid">
        <div className="profile-form__field">
          <label className="profile-form__label">
            <Building2 size={14} /> Hospital Name
          </label>
          <Input
            value={form.name}
            onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
            className="profile-form__input"
            required
          />
        </div>

        <div className="profile-form__field">
          <label className="profile-form__label">
            <Mail size={14} /> Email Address
          </label>
          <Input
            type="email"
            value={form.email}
            onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
            className="profile-form__input"
            required
          />
        </div>

        <div className="profile-form__field">
          <label className="profile-form__label">
            <Phone size={14} /> Phone Number
          </label>
          <Input
            type="tel"
            value={form.phoneNo}
            onChange={(e) => setForm((prev) => ({ ...prev, phoneNo: e.target.value }))}
            className="profile-form__input"
          />
        </div>
      </div>

      <div className="profile-form__actions">
        <p className="profile-form__hint">
          Changes to your name, email and phone number apply across your hospital
          account immediately.
        </p>
        <button type="submit" disabled={saving} className="dash-action">
          {saving ? (
            <>
              <Loader2 size={15} className="animate-spin" /> Saving...
            </>
          ) : (
            "Save changes"
          )}
        </button>
      </div>
    </form>
  );
}

export default function ProfileInformation() {
  const { hospital, loading, error, refetch } = useCurrentHospital();

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (error || !hospital) {
    return (
      <div className="dash-panel dash-empty">
        <p className="dash-empty__title">Hospital profile unavailable</p>
        <p className="dash-empty__desc">
          {error ?? "Failed to load hospital profile."}
        </p>
        <Button variant="secondary" size="sm" className="mt-4" onClick={refetch}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="dash-panel profile-card">
        <div className="profile-card__hero">
          <div className="profile-card__icon">
            <Building2 size={30} />
          </div>

          <div className="profile-card__identity">
            <p className="profile-card__eyebrow">Hospital profile</p>
            <h2 className="profile-card__name">{hospital.name}</h2>
            <div className="profile-card__badges">
              <span className="dash-tag dash-tag--accent">
                <FileText size={11} />
                Reg ID: {hospital.registrationId}
              </span>
              <span className="dash-tag">Hospital ID: {hospital.id}</span>
            </div>
          </div>
        </div>

        <div className="profile-details">
          <div className="profile-detail">
            <span className="profile-detail__icon">
              <Building2 size={15} />
            </span>
            <div className="profile-detail__main">
              <p className="profile-detail__label">Hospital Name</p>
              <p className="profile-detail__value">{hospital.name}</p>
            </div>
          </div>

          <div className="profile-detail">
            <span className="profile-detail__icon">
              <Mail size={15} />
            </span>
            <div className="profile-detail__main">
              <p className="profile-detail__label">Email Address</p>
              <p className="profile-detail__value">{hospital.email}</p>
            </div>
          </div>

          <div className="profile-detail">
            <span className="profile-detail__icon">
              <Phone size={15} />
            </span>
            <div className="profile-detail__main">
              <p className="profile-detail__label">Phone Number</p>
              <p className="profile-detail__value">{hospital.phoneNo || "—"}</p>
            </div>
          </div>

          <div className="profile-detail">
            <span className="profile-detail__icon">
              <MapPin size={15} />
            </span>
            <div className="profile-detail__main">
              <p className="profile-detail__label">Address</p>
              <p className="profile-detail__value">{hospital.address || "—"}</p>
            </div>
          </div>

          <div className="profile-detail">
            <span className="profile-detail__icon">
              <FileText size={15} />
            </span>
            <div className="profile-detail__main">
              <p className="profile-detail__label">Registration ID</p>
              <p className="profile-detail__value">{hospital.registrationId}</p>
            </div>
          </div>

          <div className="profile-detail">
            <span className="profile-detail__icon">
              <FileText size={15} />
            </span>
            <div className="profile-detail__main">
              <p className="profile-detail__label">Hospital ID</p>
              <p className="profile-detail__value">{hospital.id}</p>
            </div>
          </div>
        </div>

        <div className="profile-card__foot">
          <p className="profile-card__note">
            Your hospital profile is used for appointments, blood requests and
            donation campaigns across the Cruor network.
          </p>
          <span className="dash-tag dash-tag--accent">Verified hospital</span>
        </div>
      </div>

      <div className="dash-panel">
        <div className="dash-panel__head">
          <span className="dash-panel__title">Edit hospital details</span>
          <span className="dash-panel__meta">Updates are saved immediately</span>
        </div>
        <div className="dash-panel__body">
          <HospitalForm key={hospital.id} hospital={hospital} onSaved={refetch} />
        </div>
      </div>
    </div>
  );
}
