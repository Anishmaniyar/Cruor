import { UserPlus, Droplets, Building2 } from "lucide-react";

const steps = [
  {
    icon: UserPlus,
    title: "Register",
    desc: "Donors and hospitals create their accounts and set up their profiles.",
  },
  {
    icon: Droplets,
    title: "Donate",
    desc: "Donors discover donation opportunities, check eligibility and book appointments.",
  },
  {
    icon: Building2,
    title: "Coordinate",
    desc: "Hospitals record donations, manage blood inventory and coordinate blood requirements with other hospitals.",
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
            A simple three-step journey that keeps donors and hospitals in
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
