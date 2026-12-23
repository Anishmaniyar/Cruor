import Image from "next/image";
import {
  LayoutDashboard,
  CalendarDays,
  Megaphone,
  HeartHandshake,
  User,
  Building2,
  Package,
  Siren,
  ArrowLeftRight,
  MapPin,
  Clock,
  CalendarCheck,
  Droplets,
  Heart,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import type { ReactNode } from "react";

/* ─────────────────────────────────────────────────────────────────
   Shot frame
   ───────────────────────────────────────────────────────────────── */

function ShotWindow({
  address,
  children,
}: {
  address: string;
  children: ReactNode;
}) {
  return (
    <div className="shot-window" aria-hidden="true">
      <div className="shot-window__bar">
        <div className="shot-dots">
          <span className="shot-dot shot-dot--red" />
          <span className="shot-dot shot-dot--amber" />
          <span className="shot-dot shot-dot--green" />
        </div>
        <span className="shot-address">{address}</span>
      </div>
      {children}
    </div>
  );
}

const donorNav = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Appointments", icon: CalendarDays },
  { label: "Campaigns", icon: Megaphone },
  { label: "Donations", icon: HeartHandshake },
  { label: "Profile", icon: User },
];

const hospitalNav = [
  { label: "Dashboard", icon: LayoutDashboard },
  { label: "Appointments", icon: CalendarDays },
  { label: "Campaigns", icon: Megaphone },
  { label: "Inventory", icon: Package },
  { label: "Requests", icon: Siren },
  { label: "Transfers", icon: ArrowLeftRight },
];

function ShotSidebar({
  variant = "donor",
  active,
  user,
  sub,
}: {
  variant?: "donor" | "hospital";
  active: string;
  user?: string;
  sub?: string;
}) {
  const items = variant === "hospital" ? hospitalNav : donorNav;
  const userName = user ?? "Ananya S.";
  const userSub = sub ?? (variant === "hospital" ? "City Hospital" : "Donor");
  return (
    <aside className="shot-sidebar">
      <div className="shot-brand" title="Cruor">
        <span className="shot-brand__mark shot-brand__mark--logo">
          <Image src="/logo.svg" alt="Cruor" width={32} height={32} />
        </span>
      </div>
      <div className="shot-nav">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              title={item.label}
              className={`shot-nav__item ${
                item.label === active ? "shot-nav__item--active" : ""
              }`}
            >
              <Icon size={15} strokeWidth={1.8} />
            </div>
          );
        })}
      </div>
      <div className="shot-side-foot" title={`${userName} · ${userSub}`}>
        <span className="shot-avatar">{userName.charAt(0)}</span>
      </div>
    </aside>
  );
}

/* ─────────────────────────────────────────────────────────────────
   1 · Donor Overview
   ───────────────────────────────────────────────────────────────── */

export function OverviewMock() {
  return (
    <ShotWindow address="cruor.app/dashboard">
      <div className="shot-window__body">
        <ShotSidebar active="Overview" user="Ananya S." sub="Donor · O+" />
        <div className="shot-main shot-main--dash">
          <div className="shot-dash-head">
            <div>
              <div className="shot-dash-eyebrow">Donor overview</div>
              <div className="shot-dash-title">Good morning, Ananya.</div>
              <div className="shot-dash-sub">
                Track donations, upcoming visits and drives near you.
              </div>
            </div>
            <span className="shot-btn">
              Book donation <ArrowRight size={10} />
            </span>
          </div>

          <div className="shot-metrics">
            <div className="shot-metric">
              <div className="shot-metric__top">
                <Droplets size={10} /> Donations
              </div>
              <div className="shot-metric__value">8</div>
              <div className="shot-metric__sub">+2 this year</div>
            </div>
            <div className="shot-metric">
              <div className="shot-metric__top">
                <Heart size={10} /> Lives impacted
              </div>
              <div className="shot-metric__value">24</div>
              <div className="shot-metric__sub">Approx. 3 per donation</div>
            </div>
            <div className="shot-metric">
              <div className="shot-metric__top">
                <CalendarCheck size={10} /> Next visit
              </div>
              <div className="shot-metric__value">12 May</div>
              <div className="shot-metric__sub">City Hospital · 10:30 AM</div>
            </div>
            <div className="shot-metric">
              <div className="shot-metric__top">
                <ShieldCheck size={10} /> Eligibility
              </div>
              <div className="shot-metric__value shot-metric__value--small">
                Eligible
              </div>
              <div className="shot-metric__sub">90-day rule cleared</div>
            </div>
          </div>

          <div className="shot-dash-section">
            <div className="shot-dash-sectionhead">
              <div>
                <div className="shot-dash-sectiontitle">Your donation journey</div>
                <div className="shot-dash-sectiondesc">
                  Your next appointment and recent activity.
                </div>
              </div>
              <span className="shot-dash-link">View all</span>
            </div>
            <div className="shot-dash-grid">
              <div className="shot-panel">
                <div className="shot-panel__head">
                  <span className="shot-panel__title">Next appointment</span>
                  <span className="shot-panel__meta">Confirmed</span>
                </div>
                <div className="shot-panel__body">
                  <div className="shot-row">
                    <span className="shot-row__icon">
                      <MapPin size={9} />
                    </span>
                    <div className="shot-row__main">
                      <div className="shot-row__title">City Hospital · Blood Centre</div>
                      <div className="shot-row__sub">
                        12 May 2026 · 10:30 AM
                      </div>
                    </div>
                    <span className="shot-tag shot-tag--accent">View</span>
                  </div>
                </div>
              </div>
              <div className="shot-panel">
                <div className="shot-panel__head">
                  <span className="shot-panel__title">Recent activity</span>
                  <span className="shot-panel__meta">Completed</span>
                </div>
                <div className="shot-panel__body">
                  <div className="shot-row">
                    <span className="shot-row__icon">
                      <Droplets size={9} />
                    </span>
                    <div className="shot-row__main">
                      <div className="shot-row__title">Whole blood donation</div>
                      <div className="shot-row__sub">
                        City Hospital · 12 Mar 2026
                      </div>
                    </div>
                    <span className="shot-tag shot-tag--positive">Completed</span>
                  </div>
                  <div className="shot-row">
                    <span className="shot-row__icon">
                      <Megaphone size={9} />
                    </span>
                    <div className="shot-row__main">
                      <div className="shot-row__title">LifeStream Donation Drive</div>
                      <div className="shot-row__sub">
                        Community Hall · 28 Apr 2026
                      </div>
                    </div>
                    <span className="shot-tag shot-tag--accent">Registered</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </ShotWindow>
  );
}

/* ─────────────────────────────────────────────────────────────────
   2 · Appointment booking
   ───────────────────────────────────────────────────────────────── */

export function BookingMock() {
  return (
    <ShotWindow address="cruor.app/appointment">
      <div className="shot-window__body">
        <ShotSidebar active="Appointments" user="Ananya S." sub="Donor · O+" />
        <div className="shot-main">
          <div className="shot-topbar">
            <span className="shot-topbar__title">Book appointment</span>
            <span className="shot-pill">3 hospitals near you</span>
          </div>
          <div className="shot-panel">
            <div className="shot-panel__head">
              <span className="shot-panel__title">
                City Hospital · Blood Centre
              </span>
              <span className="shot-panel__meta">2.1 km</span>
            </div>
            <div className="shot-panel__body">
              <div className="shot-form">
                <div className="shot-field">Select date — 12 May 2026</div>
                <div className="shot-field">Select time — 10:30 AM</div>
              </div>
              <div className="shot-slots">
                {["09:00", "10:30", "12:00", "14:30"].map((t) => (
                  <span
                    key={t}
                    className={`shot-tag ${
                      t === "10:30" ? "shot-tag--accent" : "shot-tag--neutral"
                    }`}
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className="shot-panel">
            <div className="shot-panel__body">
              <div className="shot-row">
                <span className="shot-row__icon">
                  <MapPin size={9} />
                </span>
                <div className="shot-row__main">
                  <div className="shot-row__title">
                    12 May 2026 · 10:30 AM
                  </div>
                  <div className="shot-row__sub">Whole blood · ~45 min</div>
                </div>
                <span className="shot-tag shot-tag--accent">Confirm</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </ShotWindow>
  );
}

/* ─────────────────────────────────────────────────────────────────
   3 · Campaigns
   ───────────────────────────────────────────────────────────────── */

export function CampaignsMock() {
  const campaigns = [
    {
      name: "LifeStream Drive",
      place: "Community Hall",
      date: "28 Apr",
      spots: "42/60",
      tag: "Open",
      variant: "positive",
    },
    {
      name: "Campus Blood Camp",
      place: "MIT Auditorium",
      date: "02 May",
      spots: "18/40",
      tag: "Filling fast",
      variant: "warning",
    },
    {
      name: "Riverside Marathon",
      place: "Riverside Park",
      date: "09 May",
      spots: "12/80",
      tag: "Open",
      variant: "positive",
    },
  ];
  return (
    <ShotWindow address="cruor.app/campaign">
      <div className="shot-window__body">
        <ShotSidebar active="Campaigns" user="Ananya S." sub="Donor · O+" />
        <div className="shot-main">
          <div className="shot-topbar">
            <span className="shot-topbar__title">Donation drives</span>
            <span className="shot-pill">
              <span className="shot-pill__dot" /> 6 nearby
            </span>
          </div>
          <div className="shot-panel">
            <div className="shot-panel__head">
              <span className="shot-panel__title">Upcoming campaigns</span>
              <span className="shot-panel__meta">This month</span>
            </div>
            <div className="shot-panel__body">
              {campaigns.map((c) => (
                <div className="shot-row" key={c.name}>
                  <span className="shot-row__icon">
                    <Megaphone size={9} />
                  </span>
                  <div className="shot-row__main">
                    <div className="shot-row__title">{c.name}</div>
                    <div className="shot-row__sub">
                      {c.place} · {c.date} · {c.spots} donors
                    </div>
                  </div>
                  <span className={`shot-tag shot-tag--${c.variant}`}>
                    {c.tag}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </ShotWindow>
  );
}

/* ─────────────────────────────────────────────────────────────────
   3b · Donation history
   ───────────────────────────────────────────────────────────────── */

export function DonationHistoryMock() {
  const donations = [
    {
      date: "12 Mar 2026",
      place: "City Hospital",
    },
    {
      date: "04 Jan 2026",
      place: "City Hospital",
    },
    {
      date: "22 Oct 2025",
      place: "LifeStream Drive",
    },
  ];
  return (
    <ShotWindow address="cruor.app/donation">
      <div className="shot-window__body">
        <ShotSidebar active="Donations" user="Ananya S." sub="Donor · O+" />
        <div className="shot-main">
          <div className="shot-topbar">
            <span className="shot-topbar__title">Donation history</span>
            <span className="shot-pill">
              <span className="shot-pill__dot" /> 8 donations
            </span>
          </div>
          <div className="shot-kpis">
            <div className="shot-kpi">
              <div className="shot-kpi__top">
                <span className="shot-kpi__label">Total Donations</span>
                <span className="shot-kpi__icon">
                  <Droplets size={8} />
                </span>
              </div>
              <span className="shot-kpi__value">8</span>
              <span className="shot-kpi__hint">+2 this year</span>
            </div>
            <div className="shot-kpi">
              <div className="shot-kpi__top">
                <span className="shot-kpi__label">Lives Impacted</span>
                <span className="shot-kpi__icon shot-kpi__icon--green">
                  <Heart size={8} />
                </span>
              </div>
              <span className="shot-kpi__value">24</span>
              <span className="shot-kpi__hint">3 per donation</span>
            </div>
            <div className="shot-kpi">
              <div className="shot-kpi__top">
                <span className="shot-kpi__label">Last Donation</span>
                <span className="shot-kpi__icon shot-kpi__icon--amber">
                  <CalendarCheck size={8} />
                </span>
              </div>
              <span className="shot-kpi__value">12 Mar</span>
              <span className="shot-kpi__hint">City Hospital</span>
            </div>
          </div>
          <div className="shot-panel">
            <div className="shot-panel__head">
              <span className="shot-panel__title">Recorded donations</span>
              <span className="shot-panel__meta">All time</span>
            </div>
            <div className="shot-panel__body">
              {donations.map((donation) => (
                <div className="shot-row" key={donation.date}>
                  <span className="shot-row__icon">
                    <Droplets size={9} />
                  </span>
                  <div className="shot-row__main">
                    <div className="shot-row__title">
                      Whole blood · {donation.place}
                    </div>
                    <div className="shot-row__sub">{donation.date}</div>
                  </div>
                  <span className="shot-tag shot-tag--positive">Completed</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </ShotWindow>
  );
}

/* ─────────────────────────────────────────────────────────────────
   4 · Hospital inventory
   ───────────────────────────────────────────────────────────────── */

export function InventoryMock() {
  const groups = [
    { g: "A+", units: 12, pct: 60, cls: "" },
    { g: "B+", units: 8, pct: 40, cls: "" },
    { g: "O-", units: 4, pct: 20, cls: "shot-bar__fill--low" },
    { g: "AB+", units: 6, pct: 30, cls: "" },
    { g: "O+", units: 10, pct: 50, cls: "shot-bar__fill--ok" },
  ];
  return (
    <ShotWindow address="cruor.app/hospital/inventory">
      <div className="shot-window__body">
        <ShotSidebar
          variant="hospital"
          active="Inventory"
          user="City Hospital"
          sub="Blood bank"
        />
        <div className="shot-main">
          <div className="shot-topbar">
            <span className="shot-topbar__title">Inventory</span>
            <span className="shot-pill">12 units low</span>
          </div>
          <div className="shot-kpis">
            <div className="shot-kpi">
              <div className="shot-kpi__top">
                <span className="shot-kpi__label">Total Units</span>
                <span className="shot-kpi__icon">
                  <Package size={8} />
                </span>
              </div>
              <span className="shot-kpi__value">48</span>
              <span className="shot-kpi__hint">Across 8 groups</span>
            </div>
            <div className="shot-kpi">
              <div className="shot-kpi__top">
                <span className="shot-kpi__label">Low Stock</span>
                <span className="shot-kpi__icon shot-kpi__icon--amber">
                  <Siren size={8} />
                </span>
              </div>
              <span className="shot-kpi__value">3</span>
              <span className="shot-kpi__hint">Below threshold</span>
            </div>
            <div className="shot-kpi">
              <div className="shot-kpi__top">
                <span className="shot-kpi__label">Expiring</span>
                <span className="shot-kpi__icon shot-kpi__icon--green">
                  <Clock size={8} />
                </span>
              </div>
              <span className="shot-kpi__value">5</span>
              <span className="shot-kpi__hint">Within 7 days</span>
            </div>
          </div>
          <div className="shot-panel">
            <div className="shot-panel__head">
              <span className="shot-panel__title">
                Blood group distribution
              </span>
              <span className="shot-panel__meta">Units</span>
            </div>
            <div className="shot-panel__body">
              <div className="shot-bars">
                {groups.map((g) => (
                  <div className="shot-bar-row" key={g.g}>
                    <span className="shot-bar-row__label">{g.g}</span>
                    <span className="shot-bar">
                      <span
                        className={`shot-bar__fill ${g.cls}`}
                        style={{ width: `${g.pct}%` }}
                      />
                    </span>
                    <span className="shot-bar-row__value">{g.units}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </ShotWindow>
  );
}

/* ─────────────────────────────────────────────────────────────────
   5 · Requests & transfers
   ───────────────────────────────────────────────────────────────── */

export function RequestsMock() {
  const transferSteps = [
    { label: "Requested", state: "done" },
    { label: "Accepted", state: "done" },
    { label: "Dispatched", state: "done" },
    { label: "In transit", state: "active" },
    { label: "Received", state: "" },
  ];
  return (
    <ShotWindow address="cruor.app/hospital/requests">
      <div className="shot-window__body">
        <ShotSidebar
          variant="hospital"
          active="Requests"
          user="City Hospital"
          sub="Blood bank"
        />
        <div className="shot-main">
          <div className="shot-topbar">
            <span className="shot-topbar__title">Blood coordination</span>
            <span className="shot-pill">
              <span className="shot-pill__dot" /> 2 active requests
            </span>
          </div>
          <div className="shot-coord-grid">
            <div className="shot-panel">
              <div className="shot-panel__head">
                <span className="shot-panel__title">Create blood request</span>
                <span className="shot-panel__meta">REQ-2048</span>
              </div>
              <div className="shot-panel__body">
                <div className="shot-row">
                  <span className="shot-row__icon">
                    <Siren size={9} />
                  </span>
                  <div className="shot-row__main">
                    <div className="shot-row__title">O− · 2 units</div>
                    <div className="shot-row__sub">Urgent · needed today</div>
                  </div>
                  <span className="shot-tag shot-tag--negative">Urgent</span>
                </div>
                <div className="shot-field shot-field--button">
                  Submit request
                </div>
              </div>
            </div>
            <div className="shot-panel">
              <div className="shot-panel__head">
                <span className="shot-panel__title">Offers from hospitals</span>
                <span className="shot-panel__meta">2 offers</span>
              </div>
              <div className="shot-panel__body">
                <div className="shot-row">
                  <span className="shot-row__icon">
                    <Building2 size={9} />
                  </span>
                  <div className="shot-row__main">
                    <div className="shot-row__title">
                      St. Mary&apos;s · O− · 2 units
                    </div>
                    <div className="shot-row__sub">
                      Available today · 4 km away
                    </div>
                  </div>
                  <span className="shot-tag shot-tag--positive">Accept</span>
                </div>
                <div className="shot-row">
                  <span className="shot-row__icon">
                    <Building2 size={9} />
                  </span>
                  <div className="shot-row__main">
                    <div className="shot-row__title">
                      County Med · O− · 1 unit
                    </div>
                    <div className="shot-row__sub">Available tomorrow</div>
                  </div>
                  <span className="shot-tag shot-tag--neutral">Review</span>
                </div>
              </div>
            </div>
          </div>
          <div className="shot-panel">
            <div className="shot-panel__head">
              <span className="shot-panel__title">
                Transfer · St. Mary&apos;s → City Hospital
              </span>
              <span className="shot-panel__meta">TF-1042 · O− · 2 units</span>
            </div>
            <div className="shot-panel__body">
              <div className="shot-flow">
                {transferSteps.map((step) => (
                  <div
                    key={step.label}
                    className={`shot-flow__step ${
                      step.state ? `shot-flow__step--${step.state}` : ""
                    }`}
                  >
                    <span className="shot-flow__dot" />
                    <span className="shot-flow__label">{step.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </ShotWindow>
  );
}
