import {
  ArrowLeftRight,
  Building2,
  CalendarCheck,
  Droplet,
  Droplets,
  HeartHandshake,
  Package,
  Siren,
  User,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

type NetworkStep = {
  icon: LucideIcon;
  title: string;
  desc: string;
};

const donorTrack: NetworkStep[] = [
  {
    icon: User,
    title: "Donor",
    desc: "A donor chooses to give blood.",
  },
  {
    icon: CalendarCheck,
    title: "Appointment",
    desc: "A slot is booked at a verified hospital.",
  },
  {
    icon: Droplet,
    title: "Donation",
    desc: "The hospital records the completed donation.",
  },
  {
    icon: Droplets,
    title: "Blood Unit",
    desc: "The donation becomes a tracked blood unit.",
  },
];

const hospitalTrack: NetworkStep[] = [
  {
    icon: Package,
    title: "Hospital Inventory",
    desc: "The blood unit enters the hospital's inventory.",
  },
  {
    icon: Siren,
    title: "Blood Request",
    desc: "A hospital requests a specific blood group and quantity.",
  },
  {
    icon: HeartHandshake,
    title: "Offer",
    desc: "Another hospital responds with available blood units.",
  },
  {
    icon: ArrowLeftRight,
    title: "Blood Transfer",
    desc: "The transfer is tracked until the blood reaches the hospital.",
  },
];

function NetworkTrack({
  label,
  title,
  steps,
  startIndex,
  variant,
}: {
  label: string;
  title: string;
  steps: NetworkStep[];
  startIndex: number;
  variant: "donor" | "hospital";
}) {
  return (
    <div className={`network-track network-track--${variant}`}>
      <div className="network-track__head">
        <span className="network-track__label">{label}</span>
        <h3 className="network-track__title">{title}</h3>
      </div>
      <ol className="network-steps">
        {steps.map((step, i) => {
          const Icon = step.icon;
          return (
            <li className="network-step" key={step.title}>
              <span className="network-step__num">
                {String(startIndex + i).padStart(2, "0")}
              </span>
              <span className="network-step__icon">
                <Icon size={15} />
              </span>
              <div className="network-step__body">
                <span className="network-step__title">{step.title}</span>
                <span className="network-step__desc">{step.desc}</span>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export default function CoordinationNetwork() {
  return (
    <section id="network" className="network-section">
      <div className="network-inner">
        <div className="landing-heading">
          <span className="eyebrow">Connected by design</span>
          <h2 className="landing-heading__title">
            One Connected Blood Coordination Network
          </h2>
          <p className="landing-heading__sub">
            Every donation contributes to hospital inventory, and hospitals
            coordinate with each other whenever blood is needed.
          </p>
        </div>

        <div className="network-board">
          <div className="network-tracks">
            <NetworkTrack
              label="Donor contribution"
              title="From donor to blood unit"
              steps={donorTrack}
              startIndex={1}
              variant="donor"
            />
            <NetworkTrack
              label="Hospital coordination"
              title="Across hospital inventory"
              steps={hospitalTrack}
              startIndex={5}
              variant="hospital"
            />
          </div>

          <div className="network-caption">
            <span className="network-caption__icon" aria-hidden="true">
              <Building2 size={14} />
            </span>
            <p>
              Donations become hospital inventory. When blood is needed,
              hospitals coordinate through requests, offers and transfers.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
