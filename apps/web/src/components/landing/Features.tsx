import { Fragment } from "react";
import {
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  Building2,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  Droplet,
  Heart,
  LayoutDashboard,
  Megaphone,
  Package,
  Search,
  ShieldCheck,
  Siren,
  User,
  Users,
} from "lucide-react";
import {
  BookingMock,
  CampaignsMock,
  InventoryMock,
  RequestsMock,
} from "./product-shots";
import EligibilityCheck from "./EligibilityCheck";
import type { LucideIcon } from "lucide-react";

type Showcase = {
  eyebrow: string;
  title: string;
  sub: string;
  chips: { icon: LucideIcon; label: string }[];
  mock: React.ReactNode;
};

type Feature = {
  icon: LucideIcon;
  title: string;
  desc: string;
};

type AudienceGroupData = {
  id: string;
  className: string;
  badge: { icon: LucideIcon; label: string };
  title: string;
  sub: string;
  features: Feature[];
  showcases: Showcase[];
};

const donorFeatures: Feature[] = [
  {
    icon: User,
    title: "Account & profile",
    desc: "Register, sign in securely and keep your contact details and blood group up to date.",
  },
  {
    icon: ShieldCheck,
    title: "Eligibility check",
    desc: "Review eligibility criteria and know when you're ready to donate again.",
  },
  {
    icon: CalendarCheck,
    title: "Appointments",
    desc: "Browse verified hospitals, book a slot, view details or cancel eligible bookings.",
  },
  {
    icon: Megaphone,
    title: "Campaigns",
    desc: "Discover donation drives near you and register or cancel in one tap.",
  },
  {
    icon: LayoutDashboard,
    title: "Dashboard & history",
    desc: "Upcoming visits, past donations and notifications in one clear overview.",
  },
];

const hospitalFeatures: Feature[] = [
  {
    icon: Building2,
    title: "Account & dashboard",
    desc: "Register your hospital, manage its details and see operations at a glance.",
  },
  {
    icon: CalendarDays,
    title: "Appointments & campaigns",
    desc: "Manage donor appointments and publish drives with capacity and registrations.",
  },
  {
    icon: Package,
    title: "Blood inventory",
    desc: "Track units by blood group, expiry and status as donations and allocations change.",
  },
  {
    icon: Siren,
    title: "Requests & offers",
    desc: "Raise blood requests, receive offers from other hospitals and pick the best match.",
  },
  {
    icon: ArrowLeftRight,
    title: "Transfers & updates",
    desc: "Follow accepted offers through the transfer lifecycle with notifications at every step.",
  },
];

const donorShowcases: Showcase[] = [
  {
    eyebrow: "Appointments",
    title: "Book a donation in seconds",
    sub: "Browse verified hospitals near you, pick a slot that fits, and get a confirmed appointment — no phone calls, no waiting rooms.",
    chips: [
      { icon: Building2, label: "Pick hospital" },
      { icon: CalendarCheck, label: "Pick slot" },
      { icon: CheckCircle2, label: "Confirmed" },
    ],
    mock: <BookingMock />,
  },
  {
    eyebrow: "Campaigns",
    title: "Find donation drives near you",
    sub: "Discover blood donation camps and campaigns in your area, see how many spots are left, and join with one tap.",
    chips: [
      { icon: Search, label: "Discover" },
      { icon: Users, label: "Join drive" },
      { icon: Heart, label: "Give blood" },
    ],
    mock: <CampaignsMock />,
  },
];

const hospitalShowcases: Showcase[] = [
  {
    eyebrow: "Inventory",
    title: "Know your blood stock at a glance",
    sub: "Track units by blood group in real time, spot low stock before it becomes critical, and watch expiring units.",
    chips: [
      { icon: Package, label: "Units" },
      { icon: BarChart3, label: "Groups" },
      { icon: Siren, label: "Low-stock alerts" },
    ],
    mock: <InventoryMock />,
  },
  {
    eyebrow: "Requests & offers",
    title: "Requests, offers & transfers",
    sub: "Raise a blood request, review offers from nearby hospitals, and track the transfer once an offer is accepted.",
    chips: [
      { icon: Siren, label: "Request" },
      { icon: ArrowLeftRight, label: "Offer & transfer" },
      { icon: CheckCircle2, label: "Fulfilled" },
    ],
    mock: <RequestsMock />,
  },
];

const groups: AudienceGroupData[] = [
  {
    id: "donors",
    className: "feature-group--donor",
    badge: { icon: Droplet, label: "For donors" },
    title: "Donor essentials",
    sub: "Five donor-only tools — from registering and checking eligibility to booking appointments, joining campaigns and tracking your history.",
    features: donorFeatures,
    showcases: donorShowcases,
  },
  {
    id: "hospitals",
    className: "feature-group--hospital",
    badge: { icon: Building2, label: "For hospitals" },
    title: "Hospital essentials",
    sub: "Five hospital-only tools — covering appointments and campaigns, blood inventory, requests and offers, and inter-hospital transfers.",
    features: hospitalFeatures,
    showcases: hospitalShowcases,
  },
];

function ShowcaseCard({ showcase }: { showcase: Showcase }) {
  return (
    <div className="showcase">
      <div className="showcase__header">
        <span className="eyebrow showcase__eyebrow">{showcase.eyebrow}</span>
        <h4 className="showcase__title">{showcase.title}</h4>
        <p className="showcase__sub">{showcase.sub}</p>
      </div>

      <div className="showcase__stage">
        <div className="showcase__dots" aria-hidden="true" />
        <div className="showcase__inner">
          <div className="chip-tray" aria-hidden="true">
            {showcase.chips.map((chip, i) => {
              const ChipIcon = chip.icon;
              return (
                <Fragment key={chip.label}>
                  {i > 0 && (
                    <span className="chip__arrow">
                      <ArrowRight size={12} />
                    </span>
                  )}
                  <span className="chip">
                    <ChipIcon size={12} />
                    {chip.label}
                  </span>
                </Fragment>
              );
            })}
          </div>
          {showcase.mock}
        </div>
      </div>
    </div>
  );
}

export default function Features() {
  return (
    <section id="features" className="showcases">
      <div className="showcases__inner">
        <div className="landing-heading">
          <span className="eyebrow">Product showcase</span>
          <h2 className="landing-heading__title">Two focused workspaces</h2>
          <p className="landing-heading__sub">
            Five donor essentials and five hospital essentials — kept
            separate, so each side sees only the tools built for them.
          </p>
        </div>

        {groups.map((group) => {
          const BadgeIcon = group.badge.icon;
          return (
            <div
              id={group.id}
              key={group.id}
              className={`feature-group ${group.className}`}
            >
              <div className="feature-group__head">
                <span className="feature-badge">
                  <BadgeIcon size={12} />
                  {group.badge.label}
                </span>
                <h3 className="feature-group__title">{group.title}</h3>
                <p className="feature-group__sub">{group.sub}</p>
              </div>

              <div className="feature-grid">
                {group.features.map((feature, index) => {
                  const FeatureIcon = feature.icon;
                  return (
                    <div className="feature-card" key={feature.title}>
                      <div className="feature-card__top">
                        <span className="feature-card__icon">
                          <FeatureIcon size={16} />
                        </span>
                        <span className="feature-card__num">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                      </div>
                      <h4 className="feature-card__title">{feature.title}</h4>
                      <p className="feature-card__desc">{feature.desc}</p>
                    </div>
                  );
                })}
              </div>

              {group.id === "donors" && <EligibilityCheck />}

              {group.showcases.map((showcase) => (
                <ShowcaseCard key={showcase.title} showcase={showcase} />
              ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}
