"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  ClipboardList,
  Droplets,
  Megaphone,
  Package,
  Users,
} from "lucide-react";

import { getHospitalInventory, type InventoryGroup } from "@/services/bloodUnit.services";
import { BLOOD_GROUPS } from "@/lib/blood-unit-utils";
import { useAuth } from "@/lib/auth-context";
import { getHospitalDashboard } from "@/services/hospitalDashboard.services";
import { getHospitalAppointments } from "@/services/appointment.services";
import { getHospitalCampaigns } from "@/services/campaign.services";
import { getAvailableBloodRequests } from "@/services/bloodRequest.services";
import { formatAppointmentDate, formatAppointmentTime } from "@/lib/appointment-utils";

interface TodayAppointment {
  id: string;
  donorName: string;
  time: string;
  bloodGroup: string;
  status: string;
}

interface ActiveCampaign {
  id: string;
  name: string;
  date: string;
  location: string;
  registeredDonors: number;
}

interface PendingRequest {
  id: string;
  patientName: string;
  bloodGroup: string;
  priority: string;
  status: string;
}

interface DashboardAppointment {
  id: string;
  appointmentDate: string;
  appointmentTime: string;
  status: string;
  user?: { name?: string; bloodGroup?: string };
}

interface DashboardCampaign {
  id: string;
  campName: string;
  campaignDate: string;
  address?: string;
  hospital?: { address?: string };
  _count?: { campaignRegistrations?: number };
}

interface DashboardRequest {
  id: string;
  bloodGroup: string;
  priority: string;
  status: string;
  requestingHospital?: { name?: string };
}

function priorityTag(priority: string) {
  if (priority === "High" || priority === "HIGH") return "dash-tag dash-tag--warning";
  if (priority === "Medium" || priority === "MEDIUM") return "dash-tag dash-tag--accent";
  return "dash-tag";
}

export default function HospitalDashboardPage() {
  const { user } = useAuth();
  const [groups, setGroups] = useState<InventoryGroup[]>([]);
  const [availableUnits, setAvailableUnits] = useState<number | null>(null);
  const [dashboard, setDashboard] = useState<Awaited<
    ReturnType<typeof getHospitalDashboard>
  > | null>(null);
  const [todayAppointments, setTodayAppointments] = useState<TodayAppointment[]>([]);
  const [activeCampaigns, setActiveCampaigns] = useState<ActiveCampaign[]>([]);
  const [pendingRequests, setPendingRequests] = useState<PendingRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      getHospitalInventory(),
      getHospitalDashboard(),
      getHospitalAppointments(),
      getHospitalCampaigns(),
      getAvailableBloodRequests(),
    ])
      .then(([inventoryRes, dash, apptsRes, campsRes, reqsRes]) => {
        if (cancelled) return;

        const data = inventoryRes.data.inventoryData ?? [];
        setGroups(data);
        setAvailableUnits(
          data.reduce((sum, group) => sum + group._count.id, 0),
        );

        setDashboard(dash);

        const appts = (apptsRes.data ?? []) as DashboardAppointment[];
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const todayList = appts
          .filter((a) => {
            const d = new Date(a.appointmentDate);
            d.setHours(0, 0, 0, 0);
            return d.getTime() === today.getTime();
          })
          .slice(0, 5)
          .map((a) => ({
            id: a.id,
            donorName: a.user?.name ?? "Donor",
            time: formatAppointmentTime(a.appointmentTime),
            bloodGroup: a.user?.bloodGroup ?? "—",
            status: a.status === "CONFIRMED" ? "Confirmed" : "Pending",
          }));
        setTodayAppointments(todayList);

        const camps = (campsRes.data?.allCampaigns ??
          campsRes.data ?? []) as DashboardCampaign[];
        setActiveCampaigns(
          (Array.isArray(camps) ? camps : []).slice(0, 3).map((c) => ({
            id: c.id,
            name: c.campName,
            date: formatAppointmentDate(c.campaignDate),
            location: c.address ?? c.hospital?.address ?? "Location TBD",
            registeredDonors: c._count?.campaignRegistrations ?? 0,
          })),
        );

        const reqs = (reqsRes.data ?? []) as DashboardRequest[];
        setPendingRequests(
          (Array.isArray(reqs) ? reqs : []).slice(0, 4).map((r) => ({
            id: r.id,
            patientName: r.requestingHospital?.name ?? "Hospital",
            bloodGroup: r.bloodGroup,
            priority: r.priority,
            status: r.status,
          })),
        );
      })
      .catch(() => {
        /* Dashboard data failure is non-blocking */
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const distribution = useMemo(() => {
    const groupMap = new Map<string, number>();
    for (const group of groups) {
      groupMap.set(group.bloodGroup, group._count.id);
    }
    return BLOOD_GROUPS.map((group) => ({
      group,
      units: groupMap.get(group) ?? 0,
    }));
  }, [groups]);

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const hospitalName = dashboard?.hospital?.name ?? user?.name ?? "Hospital";

  const todayCount = dashboard?.appointments.today ?? todayAppointments.length;
  const runningCampaigns = dashboard?.campaigns.active ?? activeCampaigns.length;
  const pendingCount = dashboard?.bloodRequests.pending ?? pendingRequests.length;

  if (loading) {
    return (
      <main className="dash-page flex min-h-[50vh] items-center justify-center">
        <p className="text-text-secondary">Loading hospital dashboard...</p>
      </main>
    );
  }

  return (
    <main className="dash-page">
      <header className="dash-head">
        <div className="dash-head__copy">
          <p className="dash-head__eyebrow">Hospital overview</p>
          <h1 className="dash-head__title">
            {greeting}, {hospitalName}.
          </h1>
          <p className="dash-head__sub">
            A clear view of today&apos;s appointments, available inventory and
            the requests that need your attention.
          </p>
        </div>

        <div className="dash-head__actions">
          <Link href="/hospital/blood-requests/create" className="dash-action">
            Create request <ArrowRight size={14} />
          </Link>
          <Link
            href="/hospital/inventory"
            className="dash-action dash-action--secondary"
          >
            Manage inventory
          </Link>
        </div>
      </header>

      <section className="dash-section">
        <div className="dash-section__head">
          <div>
            <h2 className="dash-section__title">Today at a glance</h2>
            <p className="dash-section__desc">
              The numbers that matter most across your hospital right now.
            </p>
          </div>
        </div>

        <div className="dash-metrics">
          <div className="dash-metric">
            <div className="dash-metric__top">
              <CalendarDays size={14} className="dash-metric__icon" />
              Today&apos;s appointments
            </div>
            <p className="dash-metric__value">{todayCount}</p>
            <p className="dash-metric__sub">
              {dashboard?.appointments.confirmed ?? 0} confirmed ·{" "}
              {dashboard?.appointments.booked ?? 0} booked
            </p>
          </div>

          <div className="dash-metric">
            <div className="dash-metric__top">
              <Megaphone size={14} className="dash-metric__icon" />
              Running campaigns
            </div>
            <p className="dash-metric__value">{runningCampaigns}</p>
            <p className="dash-metric__sub">Active donation drives</p>
          </div>

          <div className="dash-metric">
            <div className="dash-metric__top">
              <Droplets size={14} className="dash-metric__icon" />
              Available blood units
            </div>
            <p className="dash-metric__value">
              {availableUnits === null ? "—" : availableUnits}
            </p>
            <p className="dash-metric__sub">Ready for use across all groups</p>
          </div>

          <div className="dash-metric">
            <div className="dash-metric__top">
              <ClipboardList size={14} className="dash-metric__icon" />
              Pending requests
            </div>
            <p className="dash-metric__value">{pendingCount}</p>
            <p className="dash-metric__sub">Awaiting review or action</p>
          </div>
        </div>
      </section>

      <section className="dash-section">
        <div className="dash-section__head">
          <div>
            <h2 className="dash-section__title">Today&apos;s schedule</h2>
            <p className="dash-section__desc">
              Upcoming donor appointments alongside your current stock.
            </p>
          </div>
          <Link href="/hospital/appointments" className="dash-link">
            View all <ArrowRight size={13} />
          </Link>
        </div>

        <div className="dash-grid">
          <div className="dash-panel">
            <div className="dash-panel__head">
              <span className="dash-panel__title">Appointments</span>
              <span className="dash-panel__meta">
                {todayAppointments.length} scheduled
              </span>
            </div>
            {todayAppointments.length === 0 ? (
              <div className="dash-empty">
                <p className="dash-empty__title">No appointments today</p>
                <p className="dash-empty__desc">
                  Today&apos;s appointments will appear here.
                </p>
              </div>
            ) : (
              <div className="dash-list">
                {todayAppointments.map((appointment) => (
                  <div key={appointment.id} className="dash-row">
                    <span className="dash-row__icon">
                      <CalendarCheck size={15} />
                    </span>
                    <div className="dash-row__main">
                      <p className="dash-row__title">{appointment.donorName}</p>
                      <p className="dash-row__sub">
                        {appointment.time} · {appointment.bloodGroup}
                      </p>
                    </div>
                    <span
                      className={`dash-tag ${
                        appointment.status === "Confirmed"
                          ? "dash-tag--positive"
                          : ""
                      }`}
                    >
                      {appointment.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="dash-stack">
            <div className="dash-panel">
              <div className="dash-panel__head">
                <span className="dash-panel__title">Inventory overview</span>
                <Link href="/hospital/inventory" className="dash-link">
                  View all
                </Link>
              </div>
              <div className="dash-panel__body">
                <div className="dash-panel__summary">
                  <span className="dash-panel__label">Available units</span>
                  <span className="dash-panel__total">
                    {availableUnits === null ? "—" : availableUnits} total
                  </span>
                </div>
                <div className="dash-stock-grid">
                  {distribution.map((item) => (
                    <div key={item.group} className="dash-stock">
                      <p className="dash-stock__group">{item.group}</p>
                      <p
                        className={`dash-stock__units ${
                          item.units === 0 ? "dash-stock__units--empty" : ""
                        }`}
                      >
                        {item.units} {item.units === 1 ? "unit" : "units"}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="dash-panel">
              <div className="dash-panel__head">
                <span className="dash-panel__title">Pending blood requests</span>
                <Link href="/hospital/blood-requests" className="dash-link">
                  View all
                </Link>
              </div>
              {pendingRequests.length === 0 ? (
                <div className="dash-empty">
                  <p className="dash-empty__title">No pending requests</p>
                  <p className="dash-empty__desc">
                    Incoming requests will appear here.
                  </p>
                </div>
              ) : (
                <div className="dash-list">
                  {pendingRequests.map((request) => (
                    <Link
                      key={request.id}
                      href="/hospital/blood-requests"
                      className="dash-row dash-row--link"
                    >
                      <span className="dash-row__icon">
                        <Droplets size={15} />
                      </span>
                      <div className="dash-row__main">
                        <p className="dash-row__title">{request.patientName}</p>
                        <p className="dash-row__sub">
                          {request.bloodGroup} · {request.status}
                        </p>
                      </div>
                      <span className={priorityTag(request.priority)}>
                        {request.priority}
                      </span>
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
            <h2 className="dash-section__title">Campaigns</h2>
            <p className="dash-section__desc">
              Active donation drives currently accepting donor registrations.
            </p>
          </div>
          <Link href="/hospital/campaigns" className="dash-link">
            Manage <ArrowRight size={13} />
          </Link>
        </div>

        <div className="dash-panel">
          {activeCampaigns.length === 0 ? (
            <div className="dash-empty">
              <p className="dash-empty__title">No active campaigns</p>
              <p className="dash-empty__desc">
                Create a campaign to start accepting registrations.
              </p>
            </div>
          ) : (
            <div className="dash-list">
              {activeCampaigns.map((campaign) => (
                <Link
                  key={campaign.id}
                  href="/hospital/campaigns"
                  className="dash-row dash-row--link"
                >
                  <span className="dash-row__icon">
                    <Megaphone size={15} />
                  </span>
                  <div className="dash-row__main">
                    <p className="dash-row__title">{campaign.name}</p>
                    <p className="dash-row__sub">
                      {campaign.date} · {campaign.location}
                    </p>
                  </div>
                  <span className="dash-tag">
                    <Users size={11} /> {campaign.registeredDonors}
                  </span>
                </Link>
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
              Four common tasks to keep your blood centre running smoothly.
            </p>
          </div>
        </div>

        <div className="dash-steps">
          {[
            {
              title: "Review today's appointments",
              desc: "Confirm bookings, record donations and manage no-shows.",
              href: "/hospital/appointments",
              icon: CalendarCheck,
            },
            {
              title: "Check inventory levels",
              desc: "See available units by blood group and expiry status.",
              href: "/hospital/inventory",
              icon: Package,
            },
            {
              title: "Respond to blood requests",
              desc: "Accept, reject and coordinate incoming requests.",
              href: "/hospital/blood-requests",
              icon: Droplets,
            },
            {
              title: "Create a donation campaign",
              desc: "Set up a new drive and track donor registrations.",
              href: "/hospital/campaigns/create",
              icon: Megaphone,
            },
          ].map((step, index) => {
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
