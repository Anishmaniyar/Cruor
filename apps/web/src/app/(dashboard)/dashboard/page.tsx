"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell as BellIcon,
  CalendarCheck,
  CalendarDays,
  Clock,
  Droplets,
  Heart,
  History,
  Megaphone,
  ShieldCheck,
  User,
} from "lucide-react";

import { getDashboard, type DashboardData } from "@/services/dashboard.services";
import {
  getDonationDashboard,
  type DonationDashboardData,
} from "@/services/donation.services";
import { getMyAppointments } from "@/services/appointment.services";
import { getNotifications, type NotificationItem } from "@/services/notification.services";
import { checkEligibility, type EligibilityResult } from "@/services/eligibility.services";
import { useCurrentUser } from "@/lib/use-current-user";
import { parseDateOnly } from "@/lib/date-utils";

interface DashboardAppointment {
  status?: string;
  appointmentDate: string;
  appointmentTime: string;
  hospital?: { name?: string };
}

function formatDate(value: string): string {
  const date = parseDateOnly(value);
  if (!date) return value;
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function formatShortDate(value: string): string {
  const date = parseDateOnly(value);
  if (!date) return value;
  return date.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTime(time: string): string {
  const [hours, minutes] = time.split(":").map(Number);
  const period = hours >= 12 ? "PM" : "AM";
  const displayHours = hours % 12 || 12;
  return `${displayHours}:${String(minutes).padStart(2, "0")} ${period}`;
}

export default function DashboardPage() {
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [donationData, setDonationData] = useState<DonationDashboardData | null>(null);
  const [appointmentData, setAppointmentData] = useState<{
    appointments?: DashboardAppointment[];
  } | null>(null);
  const [notificationData, setNotificationData] = useState<NotificationItem[] | null>(
    null,
  );
  const [eligibilityData, setEligibilityData] = useState<EligibilityResult | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user } = useCurrentUser();

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dash, donation, appointments, notifications, eligibility] =
        await Promise.allSettled([
          getDashboard(),
          getDonationDashboard(),
          getMyAppointments(),
          getNotifications(),
          checkEligibility(),
        ]);

      if (dash.status === "fulfilled") setDashboardData(dash.value);
      if (donation.status === "fulfilled") setDonationData(donation.value.data);
      if (appointments.status === "fulfilled") {
        setAppointmentData(appointments.value.data);
      }
      if (notifications.status === "fulfilled") {
        setNotificationData(notifications.value);
      }
      if (eligibility.status === "fulfilled") {
        setEligibilityData(eligibility.value);
      }
    } catch {
      setError("Failed to load your dashboard. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return (
      <main className="dash-page">
        <div className="space-y-6 animate-pulse">
          <div className="h-4 w-24 rounded bg-surface-hover" />
          <div className="h-12 w-2/3 rounded bg-surface-hover" />
          <div className="h-4 w-80 rounded bg-surface-hover" />
          <div className="grid grid-cols-2 gap-6 pt-8 lg:grid-cols-4">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="h-24 rounded-2xl bg-surface-hover" />
            ))}
          </div>
          <div className="grid gap-6 pt-4 lg:grid-cols-2">
            <div className="h-72 rounded-2xl bg-surface-hover" />
            <div className="h-72 rounded-2xl bg-surface-hover" />
          </div>
        </div>
      </main>
    );
  }

  if (error && !dashboardData && !donationData) {
    return (
      <main className="dash-page">
        <div className="dash-panel dash-empty">
          <p className="dash-empty__title">Dashboard unavailable</p>
          <p className="dash-empty__desc">{error}</p>
          <button type="button" onClick={loadDashboard} className="dash-empty__link">
            Try again <ArrowRight size={13} />
          </button>
        </div>
      </main>
    );
  }

  const totalDonations =
    donationData?.totalDonations ?? dashboardData?.totalDonations ?? 0;
  const livesImpacted =
    donationData?.livesImpacted ?? dashboardData?.livesImpacted ?? 0;
  const donationHistory = donationData?.donationHistory ?? [];
  const nextAppointment = dashboardData?.nextAppointment ?? null;
  const eligibilityDate = dashboardData?.eligiblity ?? null;
  const nearbyCampaigns = dashboardData?.nearByCampaigns ?? [];
  const notifications = notificationData ?? [];

  const upcomingAppointments =
    appointmentData?.appointments?.filter(
      (appointment) =>
        appointment.status === "BOOKED" || appointment.status === "CONFIRMED",
    ) ?? [];
  const nextApt = upcomingAppointments[0] ?? null;

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const firstName = user?.name?.split(" ")[0] ?? "there";

  const setupSteps = [
    {
      title: "Book your next appointment",
      desc: "Choose a hospital and a time that works for you.",
      href: "/appointment",
      icon: CalendarDays,
    },
    {
      title: "Find a donation drive",
      desc: "Browse active campaigns happening around you.",
      href: "/campaign",
      icon: Megaphone,
    },
    {
      title: "Review your donation history",
      desc: "See every donation and the lives you have touched.",
      href: "/donation",
      icon: History,
    },
    {
      title: "Keep your donor profile current",
      desc: "Check your blood group, contact details and preferences.",
      href: "/profile",
      icon: User,
    },
  ];

  return (
    <main className="dash-page">
      <header className="dash-head">
        <div className="dash-head__copy">
          <p className="dash-head__eyebrow">Donor overview</p>
          <h1 className="dash-head__title">
            {greeting}, {firstName}.
          </h1>
          <p className="dash-head__sub">
            Track your donations, eligibility and upcoming drives from one
            quiet, focused place.
          </p>
        </div>

        <div className="dash-head__actions">
          <Link href="/appointment" className="dash-action">
            Book appointment <ArrowRight size={14} />
          </Link>
          <Link href="/campaign" className="dash-action dash-action--secondary">
            Browse campaigns
          </Link>
        </div>
      </header>

      <section className="dash-section">
        <div className="dash-section__head">
          <div>
            <h2 className="dash-section__title">Your impact</h2>
            <p className="dash-section__desc">
              A quiet snapshot of your donation activity and what is next.
            </p>
          </div>
        </div>

        <div className="dash-metrics">
          <div className="dash-metric">
            <div className="dash-metric__top">
              <Droplets size={14} className="dash-metric__icon" />
              Total donations
            </div>
            <p className="dash-metric__value">{totalDonations}</p>
            <p className="dash-metric__sub">
              {totalDonations === 0
                ? "No donations recorded yet"
                : "Completed donations on record"}
            </p>
          </div>

          <div className="dash-metric">
            <div className="dash-metric__top">
              <Heart size={14} className="dash-metric__icon" />
              Lives impacted
            </div>
            <p className="dash-metric__value">{livesImpacted}</p>
            <p className="dash-metric__sub">Each donation can help up to 3 people</p>
          </div>

          <div className="dash-metric">
            <div className="dash-metric__top">
              <CalendarCheck size={14} className="dash-metric__icon" />
              Next appointment
            </div>
            {nextApt ? (
              <>
                <p className="dash-metric__value dash-metric__value--small">
                  {formatDate(nextApt.appointmentDate)}
                </p>
                <p className="dash-metric__sub">
                  {formatTime(nextApt.appointmentTime)} ·{" "}
                  {nextApt.hospital?.name ?? "Hospital"}
                </p>
              </>
            ) : nextAppointment ? (
              <>
                <p className="dash-metric__value dash-metric__value--small">
                  {formatDate(nextAppointment.date)}
                </p>
                <p className="dash-metric__sub">
                  {formatTime(nextAppointment.time)} · {nextAppointment.hospital}
                </p>
              </>
            ) : (
              <>
                <p className="dash-metric__value dash-metric__value--small">None</p>
                <p className="dash-metric__sub">No appointment scheduled</p>
              </>
            )}
          </div>

          <div className="dash-metric">
            <div className="dash-metric__top">
              <ShieldCheck size={14} className="dash-metric__icon" />
              Eligibility
            </div>
            {eligibilityDate ? (
              <>
                <p className="dash-metric__value dash-metric__value--small">
                  {formatDate(eligibilityDate)}
                </p>
                <p className="dash-metric__sub">Next eligible donation date</p>
              </>
            ) : (
              <>
                <p className="dash-metric__value dash-metric__value--small">
                  Eligible
                </p>
                <p className="dash-metric__sub">You can donate now</p>
              </>
            )}
            {eligibilityData && !eligibilityData.eligible && (
              <p className="dash-metric__sub">
                {eligibilityData.reasons.join(" ")}
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="dash-section">
        <div className="dash-section__head">
          <div>
            <h2 className="dash-section__title">Donation journey</h2>
            <p className="dash-section__desc">
              Your most recent donations and the places they took place.
            </p>
          </div>
          <Link href="/donation" className="dash-link">
            View history <ArrowRight size={13} />
          </Link>
        </div>

        <div className="dash-grid">
          <div className="dash-panel">
            <div className="dash-panel__head">
              <span className="dash-panel__title">Recent donations</span>
              <span className="dash-panel__meta">
                {donationHistory.length} records
              </span>
            </div>

            {donationHistory.length === 0 ? (
              <div className="dash-empty">
                <p className="dash-empty__title">No donations yet</p>
                <p className="dash-empty__desc">
                  Your completed donations will appear here.
                </p>
                <Link href="/campaign" className="dash-empty__link">
                  Find a campaign <ArrowRight size={13} />
                </Link>
              </div>
            ) : (
              <div className="dash-list">
                {donationHistory.slice(0, 5).map((donation) => (
                  <div key={donation.id} className="dash-row">
                    <span className="dash-row__icon">
                      {donation.type === "Campaign" ? (
                        <Megaphone size={15} />
                      ) : (
                        <Droplets size={15} />
                      )}
                    </span>
                    <div className="dash-row__main">
                      <p className="dash-row__title">{donation.hospitalName}</p>
                      <p className="dash-row__sub">
                        {donation.type} donation · {formatDate(donation.donationDate)}
                        {donation.time ? ` · ${formatTime(donation.time)}` : ""}
                      </p>
                    </div>
                    <span
                      className={`dash-tag ${
                        donation.status === "COMPLETED"
                          ? "dash-tag--positive"
                          : "dash-tag--warning"
                      }`}
                    >
                      {donation.status === "COMPLETED" ? "Completed" : "Rejected"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="dash-stack">
            <div className="dash-panel">
              <div className="dash-panel__head">
                <span className="dash-panel__title">Next appointment</span>
                <Link href="/appointment" className="dash-link">
                  Manage
                </Link>
              </div>

              {nextApt ? (
                <div className="dash-list">
                  <div className="dash-row">
                    <span className="dash-row__icon">
                      <CalendarCheck size={15} />
                    </span>
                    <div className="dash-row__main">
                      <p className="dash-row__title">
                        {nextApt.hospital?.name ?? "Hospital"}
                      </p>
                      <p className="dash-row__sub">
                        Blood donation appointment
                      </p>
                    </div>
                    <span className="dash-tag dash-tag--accent">
                      {nextApt.status === "CONFIRMED" ? "Confirmed" : "Booked"}
                    </span>
                  </div>
                  <div className="dash-row">
                    <span className="dash-row__icon">
                      <CalendarDays size={15} />
                    </span>
                    <div className="dash-row__main">
                      <p className="dash-row__sub">Date</p>
                      <p className="dash-row__title">
                        {formatDate(nextApt.appointmentDate)}
                      </p>
                    </div>
                  </div>
                  <div className="dash-row">
                    <span className="dash-row__icon">
                      <Clock size={15} />
                    </span>
                    <div className="dash-row__main">
                      <p className="dash-row__sub">Time</p>
                      <p className="dash-row__title">
                        {formatTime(nextApt.appointmentTime)}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="dash-empty">
                  <p className="dash-empty__title">No upcoming appointment</p>
                  <p className="dash-empty__desc">
                    Pick a hospital and schedule your next donation.
                  </p>
                  <Link href="/appointment" className="dash-empty__link">
                    Book appointment <ArrowRight size={13} />
                  </Link>
                </div>
              )}
            </div>

            <div className="dash-panel">
              <div className="dash-panel__head">
                <span className="dash-panel__title">Nearby blood drives</span>
                <Link href="/campaign" className="dash-link">
                  View all
                </Link>
              </div>

              {nearbyCampaigns.length === 0 ? (
                <div className="dash-empty">
                  <p className="dash-empty__title">No nearby campaigns</p>
                  <p className="dash-empty__desc">
                    Check back later or browse all campaigns.
                  </p>
                </div>
              ) : (
                <div className="dash-list">
                  {nearbyCampaigns.slice(0, 3).map((campaign) => (
                    <Link
                      key={campaign.id}
                      href={`/campaign/register/${campaign.id}`}
                      className="dash-row dash-row--link"
                    >
                      <span className="dash-row__icon">
                        <Megaphone size={15} />
                      </span>
                      <div className="dash-row__main">
                        <p className="dash-row__title">{campaign.campName}</p>
                        <p className="dash-row__sub">
                          {formatShortDate(campaign.campaignDate)} ·{" "}
                          {campaign.address || campaign.hospital.address || "Location TBD"}
                        </p>
                      </div>
                      <span className="dash-tag">{campaign.hospital.name}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="dash-section">
        <div className="dash-section__head">
          <div>
            <h2 className="dash-section__title">Notifications</h2>
            <p className="dash-section__desc">
              Recent updates about your donations and appointments.
            </p>
          </div>
        </div>

        <div className="dash-panel">
          {notifications.length === 0 ? (
            <div className="dash-empty">
              <p className="dash-empty__title">No notifications</p>
              <p className="dash-empty__desc">
                You are all caught up.
              </p>
            </div>
          ) : (
            <div className="dash-list">
              {notifications.slice(0, 5).map((notification) => (
                <div key={notification.id} className="dash-row">
                  <span className="dash-row__icon">
                    <BellIcon />
                  </span>
                  <div className="dash-row__main">
                    <p className="dash-row__title">{notification.title}</p>
                    <p className="dash-row__sub">{notification.message}</p>
                  </div>
                  <span
                    className={`dash-tag ${
                      notification.isRead ? "" : "dash-tag--accent"
                    }`}
                  >
                    {notification.isRead ? "Read" : "New"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="dash-section">
        <div className="dash-section__head">
          <div>
            <h2 className="dash-section__title">Get set up</h2>
            <p className="dash-section__desc">
              Four simple steps to keep your donation journey moving.
            </p>
          </div>
        </div>

        <div className="dash-steps">
          {setupSteps.map((step, index) => {
            const Icon = step.icon;
            return (
              <Link key={step.href} href={step.href} className="dash-step">
                <span className="dash-step__index">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="dash-row__icon">
                  <Icon size={15} />
                </span>
                <div className="dash-step__main">
                  <p className="dash-step__title">{step.title}</p>
                  <p className="dash-step__desc">{step.desc}</p>
                </div>
                <ArrowRight size={15} className="dash-step__arrow" />
              </Link>
            );
          })}
        </div>
      </section>
    </main>
  );
}
