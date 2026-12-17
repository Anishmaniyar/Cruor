import { Fragment } from "react";
import {
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  Bell,
  Building2,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  Droplet,
  Droplets,
  Heart,
  History,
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
  DonationHistoryMock,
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
  steps?: { title: string; desc: string }[];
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
    title: "Profile & account",
    desc: "Create your donor profile and keep your personal details and blood group up to date.",
  },
  {
    icon: ShieldCheck,
    title: "Eligibility & availability",
    desc: "Check eligibility criteria and know when you're ready to donate again.",
  },
  {
    icon: CalendarCheck,
    title: "Appointment booking",
    desc: "Book, view and manage donation appointments at verified hospitals.",
  },
  {
    icon: Megaphone,
    title: "Campaign discovery",
    desc: "Discover donation drives near you and register in a tap.",
  },
  {
    icon: History,
    title: "Donation history",
    desc: "Review your past donations, contribution history and notifications in one clear timeline.",
  },
];

const hospitalFeatures: Feature[] = [
  {
    icon: Building2,
    title: "Profile & account",
    desc: "Register your hospital and keep its profile and account details up to date.",
  },
  {
    icon: LayoutDashboard,
    title: "Hospital dashboard",
    desc: "See appointments, inventory and blood requests at a glance.",
  },
  {
    icon: CalendarCheck,
    title: "Appointment management",
    desc: "Review and manage donor appointments and their status.",
  },
  {
    icon: CalendarDays,
    title: "Campaign management",
    desc: "Publish donation drives and track donor registrations.",
  },
  {
    icon: Droplet,
    title: "Donation recording",
    desc: "Record completed donations and add blood units to inventory.",
  },
  {
    icon: Package,
    title: "Blood inventory",
    desc: "Track units by blood group, availability, expiry and status.",
  },
  {
    icon: Siren,
    title: "Requests & offers",
    desc: "Raise blood requests and review offers from other hospitals.",
  },
  {
    icon: ArrowLeftRight,
    title: "Transfer management",
    desc: "Monitor accepted offers through the transfer lifecycle.",
  },
  {
    icon: Bell,
    title: "Notifications",
    desc: "Stay informed about appointments, requests, offers and transfers.",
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
  {
    eyebrow: "Donation history",
    title: "Track Your Donation History",
    sub: "View your previously recorded donations, track your contribution history and stay informed about your donation activity.",
    chips: [
      { icon: History, label: "Recorded donations" },
      { icon: Droplets, label: "Contribution history" },
      { icon: Bell, label: "Stay informed" },
    ],
    mock: <DonationHistoryMock />,
  },
];

const hospitalShowcases: Showcase[] = [
  {
    eyebrow: "Inventory",
    title: "Know your blood stock at a glance",
    sub: "Track blood units, blood groups, availability, expiry dates and inventory status from a centralized dashboard.",
    chips: [
      { icon: Package, label: "Units" },
      { icon: BarChart3, label: "Blood groups" },
      { icon: Siren, label: "Expiry & status" },
    ],
    mock: <InventoryMock />,
  },
  {
    eyebrow: "Requests, offers & transfers",
    title: "Coordinate blood between hospitals",
    sub: "Raise a request for the blood groups and quantities you need, review offers from other hospitals and follow the transfer from dispatch to receipt.",
    chips: [
      { icon: Siren, label: "Create request" },
      { icon: Building2, label: "Review offers" },
      { icon: ArrowLeftRight, label: "Track transfer" },
    ],
    steps: [
      {
        title: "Create Blood Requests",
        desc: "Hospitals request specific blood groups and quantities.",
      },
      {
        title: "Manage Offers",
        desc: "Other hospitals respond with available blood units, and requesting hospitals review and select suitable offers.",
      },
      {
        title: "Track Blood Transfers",
        desc: "Hospitals monitor the transfer lifecycle between participating institutions.",
      },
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
    sub: "Five donor essentials — manage your profile, check eligibility, book appointments, join campaigns and track your donation history.",
    features: donorFeatures,
    showcases: donorShowcases,
  },
  {
    id: "hospitals",
    className: "feature-group--hospital",
    badge: { icon: Building2, label: "For hospitals" },
    title: "Hospital essentials",
    sub: "Nine hospital essentials — manage your profile and dashboard, appointments, campaigns, donation recording, inventory, requests, offers, transfers and notifications.",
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

      {showcase.steps && (
        <div className="showcase-steps">
          {showcase.steps.map((step, i) => (
            <div className="showcase-step" key={step.title}>
              <span className="showcase-step__num">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h5 className="showcase-step__title">{step.title}</h5>
              <p className="showcase-step__desc">{step.desc}</p>
            </div>
          ))}
        </div>
      )}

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
            Five donor essentials and nine hospital essentials — kept separate,
            so each side sees only the tools built for them.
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
