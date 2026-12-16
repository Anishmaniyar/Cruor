import {
  Droplet,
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
  CheckCircle2,
  Droplets,
  Heart,
  ShieldCheck,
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
  return (
    <aside className="shot-sidebar">
      <div className="shot-brand">
        <span className="shot-brand__mark">
          <Droplet size={9} />
        </span>
        <span className="shot-brand__name">Cruor</span>
      </div>
      <div className="shot-nav">
        <span className="shot-nav__label">
          {variant === "hospital" ? "Hospital" : "Workspace"}
        </span>
        {items.map((item) => (
          <div
            key={item.label}
            className={`shot-nav__item ${
              item.label === active ? "shot-nav__item--active" : ""
            }`}
          >
            <span className="shot-nav__dot" />
            {item.label}
          </div>
        ))}
      </div>
      <div className="shot-side-foot">
        <span className="shot-avatar">{(user ?? "A").charAt(0)}</span>
        <div className="shot-side-foot__text">
          <div className="shot-side-foot__name">{user ?? "Ananya S."}</div>
          <div>{sub ?? (variant === "hospital" ? "City Hospital" : "Donor")}</div>
        </div>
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
        <div className="shot-main">
          <div className="shot-topbar">
            <span className="shot-topbar__title">Overview</span>
            <span className="shot-pill">
              <span className="shot-pill__dot" /> Eligible to donate
            </span>
          </div>
          <div className="shot-kpis">
            <div className="shot-kpi">
              <div className="shot-kpi__top">
                <span className="shot-kpi__label">Donations</span>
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
                <span className="shot-kpi__label">Next Visit</span>
                <span className="shot-kpi__icon shot-kpi__icon--amber">
                  <CalendarCheck size={8} />
                </span>
              </div>
              <span className="shot-kpi__value">12 May</span>
              <span className="shot-kpi__hint">City Hospital · 10:30</span>
            </div>
          </div>
          <div className="shot-panel">
            <div className="shot-panel__head">
              <span className="shot-panel__title">Recent activity</span>
              <span className="shot-panel__meta">View all</span>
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
              <div className="shot-row">
                <span className="shot-row__icon">
                  <ShieldCheck size={9} />
                </span>
                <div className="shot-row__main">
                  <div className="shot-row__title">Eligibility check</div>
                  <div className="shot-row__sub">
                    Cleared to donate · 90-day rule
                  </div>
                </div>
                <span className="shot-tag shot-tag--positive">Eligible</span>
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
            <span className="shot-topbar__title">Blood requests</span>
            <span className="shot-pill">2 urgent</span>
          </div>
          <div className="shot-panel">
            <div className="shot-panel__head">
              <span className="shot-panel__title">Incoming requests</span>
              <span className="shot-panel__meta">Open</span>
            </div>
            <div className="shot-panel__body">
              <div className="shot-row">
                <span className="shot-row__icon">
                  <Siren size={9} />
                </span>
                <div className="shot-row__main">
                  <div className="shot-row__title">
                    County Med · O- · 2 units
                  </div>
                  <div className="shot-row__sub">
                    Requested 4 min ago · Critical
                  </div>
                </div>
                <span className="shot-tag shot-tag--negative">Urgent</span>
              </div>
              <div className="shot-row">
                <span className="shot-row__icon">
                  <Building2 size={9} />
                </span>
                <div className="shot-row__main">
                  <div className="shot-row__title">
                    St. Mary&apos;s · A+ · 1 unit
                  </div>
                  <div className="shot-row__sub">
                    Requested 22 min ago · Standard
                  </div>
                </div>
                <span className="shot-tag shot-tag--warning">Pending</span>
              </div>
              <div className="shot-row">
                <span className="shot-row__icon">
                  <ArrowLeftRight size={9} />
                </span>
                <div className="shot-row__main">
                  <div className="shot-row__title">
                    Transfer to City Hospital · B+
                  </div>
                  <div className="shot-row__sub">
                    Dispatched · arriving in 15 min
                  </div>
                </div>
                <span className="shot-tag shot-tag--accent">In transit</span>
              </div>
            </div>
          </div>
          <div className="shot-panel">
            <div className="shot-panel__body">
              <div className="shot-row">
                <span className="shot-row__icon">
                  <CheckCircle2 size={9} />
                </span>
                <div className="shot-row__main">
                  <div className="shot-row__title">Weekly fulfilment rate</div>
                  <div className="shot-row__sub">
                    94% of requests matched within 30 min
                  </div>
                </div>
                <span className="shot-tag shot-tag--positive">Healthy</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </ShotWindow>
  );
}
