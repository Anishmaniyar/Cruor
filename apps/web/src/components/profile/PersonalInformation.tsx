"use client";

import { useState } from "react";
import {
  Droplets,
  Mail,
  Phone,
  User,
  Users,
  CalendarDays,
  MapPin,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

import { useCurrentUser } from "@/lib/use-current-user";
import { parseDateOnly } from "@/lib/date-utils";
import { updateUserProfile } from "@/services/auth.services";
import { getErrorMessage } from "@/lib/error";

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

export default function PersonalInformation() {
  const { user, loading, refetch } = useCurrentUser();

  const [form, setForm] = useState({
    name: user?.name ?? "",
    email: user?.email ?? "",
    phoneNo: user?.phoneNo ?? "",
    gender: user?.gender ?? "other",
    address: user?.address ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.name.trim() || !form.email.trim()) {
      toast.error("Name and email are required");
      return;
    }

    try {
      setSaving(true);
      await updateUserProfile({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phoneNo: form.phoneNo.trim() || undefined,
        gender: form.gender,
        address: form.address.trim() || undefined,
      });

      toast.success("Profile updated successfully");
      setEditing(false);
      await refetch();
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to update profile"));
    } finally {
      setSaving(false);
    }
  };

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
    {
      label: "Address",
      value: user.address ?? "—",
      icon: <MapPin size={15} />,
    },
  ];

  return (
    <div className="dash-panel profile-card">
      <div className="dash-panel__head">
        <span className="dash-panel__title">Personal information</span>
        {!editing && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setForm({
                name: user.name,
                email: user.email,
                phoneNo: user.phoneNo ?? "",
                gender: user.gender ?? "other",
                address: user.address ?? "",
              });
              setEditing(true);
            }}
          >
            Edit
          </Button>
        )}
      </div>

      {editing ? (
        <form onSubmit={handleSave} className="profile-form">
          <div className="profile-form__grid">
            <div className="profile-form__field">
              <label className="profile-form__label">
                <User size={14} /> Full Name
              </label>
              <Input
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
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
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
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
                onChange={(e) => setForm((p) => ({ ...p, phoneNo: e.target.value }))}
                className="profile-form__input"
              />
            </div>

            <div className="profile-form__field">
              <label className="profile-form__label">
                <Users size={14} /> Gender
              </label>
              <select
                value={form.gender}
                onChange={(e) => setForm((p) => ({ ...p, gender: e.target.value }))}
                className="profile-form__input"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div className="profile-form__field">
              <label className="profile-form__label">
                <MapPin size={14} /> Address
              </label>
              <Input
                value={form.address}
                onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                className="profile-form__input"
              />
            </div>
          </div>

          <div className="profile-form__actions">
            <button
              type="button"
              className="dash-action dash-action--secondary"
              onClick={() => setEditing(false)}
              disabled={saving}
            >
              Cancel
            </button>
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
      ) : (
        <>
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
        </>
      )}
    </div>
  );
}
