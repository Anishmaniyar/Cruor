"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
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

const todayAppointments = [
  {
    id: "apt-1",
    donorName: "Ravi Sharma",
    time: "09:00 AM",
    bloodGroup: "O+",
    status: "Confirmed",
  },
  {
    id: "apt-2",
    donorName: "Priya Patel",
    time: "10:30 AM",
    bloodGroup: "A+",
    status: "Pending",
  },
  {
    id: "apt-3",
    donorName: "Amit Singh",
    time: "11:45 AM",
    bloodGroup: "B+",
    status: "Confirmed",
  },
  {
    id: "apt-4",
    donorName: "Sneha Reddy",
    time: "02:00 PM",
    bloodGroup: "AB+",
    status: "Pending",
  },
  {
    id: "apt-5",
    donorName: "Vikram Joshi",
    time: "03:30 PM",
    bloodGroup: "O-",
    status: "Confirmed",
  },
];

const activeCampaigns = [
  {
    id: "camp-1",
    name: "Summer Blood Drive",
    date: "Aug 20, 2026",
    location: "City Blood Bank, Pune",
    registeredDonors: 24,
  },
  {
    id: "camp-2",
    name: "Corporate Donation Camp",
    date: "Aug 25, 2026",
    location: "Tech Park, Mumbai",
    registeredDonors: 18,
  },
  {
    id: "camp-3",
    name: "Emergency Drive",
    date: "Sep 01, 2026",
    location: "District Hospital, Nagpur",
    registeredDonors: 12,
  },
];

const pendingRequests = [
  {
    id: "req-1",
    patientName: "Ananya Verma",
    bloodGroup: "O+",
    priority: "High",
    status: "Pending",
  },
  {
    id: "req-2",
    patientName: "Rajesh Kumar",
    bloodGroup: "A-",
    priority: "Medium",
    status: "Pending",
  },
  {
    id: "req-3",
    patientName: "Meera Nair",
    bloodGroup: "B+",
    priority: "High",
    status: "In Progress",
  },
  {
    id: "req-4",
    patientName: "Sunil Patil",
    bloodGroup: "AB+",
    priority: "Low",
    status: "Pending",
  },
];

const setupSteps = [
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
];

function priorityTag(priority: string) {
  if (priority === "High") return "dash-tag dash-tag--warning";
  if (priority === "Medium") return "dash-tag dash-tag--accent";
  return "dash-tag";
}

export default function HospitalDashboardPage() {
  const { user } = useAuth();
  const [groups, setGroups] = useState<InventoryGroup[]>([]);
  const [availableUnits, setAvailableUnits] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    getHospitalInventory()
      .then((response) => {
        if (cancelled) return;
        const data = response.data.inventoryData ?? [];
        setGroups(data);
        setAvailableUnits(
          data.reduce((sum, group) => sum + group._count.id, 0),
        );
      })
      .catch(() => {
        /* Dashboard inventory failure is non-blocking */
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
  const hospitalName = user?.name ?? "Hospital";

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

      <div className="dash-banner dash-banner--top">
        <AlertTriangle size={17} className="dash-banner__icon" />
        <span className="dash-banner__text">
          <strong>Attention required</strong> · 2 appointments await
          confirmation · 1 high-priority request · 3 units expiring within 7
          days
        </span>
        <Link href="/hospital/appointments" className="dash-banner__link">
          Review <ArrowRight size={13} />
        </Link>
      </div>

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
            <p className="dash-metric__value">8</p>
            <p className="dash-metric__sub">5 confirmed · 3 pending</p>
          </div>

          <div className="dash-metric">
            <div className="dash-metric__top">
              <Megaphone size={14} className="dash-metric__icon" />
              Running campaigns
            </div>
            <p className="dash-metric__value">3</p>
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
            <p className="dash-metric__value">5</p>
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
