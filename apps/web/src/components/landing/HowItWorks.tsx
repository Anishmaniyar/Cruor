import {
  UserPlus,
  CalendarCheck,
  Droplets,
  PackageCheck,
  Heart,
} from "lucide-react";

const steps = [
  {
    icon: UserPlus,
    title: "Register",
    desc: "Create your donor or hospital account in a couple of minutes.",
  },
  {
    icon: CalendarCheck,
    title: "Book or join",
    desc: "Schedule an appointment or join a donation drive near you.",
  },
  {
    icon: Droplets,
    title: "Donate",
    desc: "Visit the hospital and complete your blood donation.",
  },
  {
    icon: PackageCheck,
    title: "Inventory updated",
    desc: "Blood units are added to the hospital's inventory instantly.",
  },
  {
    icon: Heart,
    title: "Lives saved",
    desc: "Blood reaches patients across hospitals when they need it.",
  },
];

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="steps-section">
      <div className="steps-inner">
        <div className="landing-heading">
          <span className="eyebrow">How Cruor works</span>
          <h2 className="landing-heading__title">
            From sign-up to saving lives
          </h2>
          <p className="landing-heading__sub">
            A simple, transparent process that keeps donors and hospitals in
            sync.
          </p>
        </div>

        <div className="steps-grid">
          {steps.map((step, i) => (
            <div className="step-card" key={step.title}>
              <div className="step-card__num">
                {String(i + 1).padStart(2, "0")}
              </div>
              <div className="step-card__icon">
                <step.icon size={18} />
              </div>
              <h3 className="step-card__title">{step.title}</h3>
              <p className="step-card__desc">{step.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
