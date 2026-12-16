import Link from "next/link";
import { ArrowRight, ArrowUpRight, ShieldCheck } from "lucide-react";
import { OverviewMock } from "./product-shots";

export default function Hero() {
  return (
    <section id="hero" className="hero">
      <div className="hero__glow" aria-hidden="true" />
      <div className="hero__inner">
        <span className="eyebrow hero__eyebrow">
          Blood donation, coordinated
        </span>
        <h1 className="hero__title">
          Every drop counts.
          <br />
          <span className="hero__title-muted">
            Every donor is a lifeline.
          </span>
        </h1>
        <p className="hero__sub">
          Cruor connects donors, hospitals, and patients on one calm, reliable
          platform — book appointments, join nearby drives, and keep
          life-saving blood inventory moving.
        </p>
        <div className="hero__cta">
          <Link href="/signup" className="btn btn--primary btn--lg">
            Become a donor
            <ArrowRight size={16} />
          </Link>
          <Link href="/hospital/login" className="hero__link">
            Hospital portal
            <ArrowUpRight size={14} />
          </Link>
        </div>
        <div className="hero__proof">
          <ShieldCheck size={14} />
          <span>
            Trusted by 10,000+ donors and 500+ hospitals across India
          </span>
        </div>

        <div className="hero__mock">
          <div className="hero__guide" aria-hidden="true" />
          <span className="hero__marker hero__marker--tl" aria-hidden="true">
            +
          </span>
          <span className="hero__marker hero__marker--tr" aria-hidden="true">
            +
          </span>
          <span className="hero__marker hero__marker--bl" aria-hidden="true">
            +
          </span>
          <span className="hero__marker hero__marker--br" aria-hidden="true">
            +
          </span>
          <OverviewMock />
        </div>
      </div>
    </section>
  );
}
