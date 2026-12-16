import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function CtaPanel() {
  return (
    <section id="about" className="cta-panel">
      <div className="cta-panel__inner">
        <div className="cta-card">
          <div className="cta-card__inner">
            <span className="eyebrow">Ready when you are</span>
            <h2 className="cta-card__title">Give a little. Save a life.</h2>
            <p className="cta-card__sub">
              Join thousands of donors and hospitals keeping blood supply steady
              — every drop counts.
            </p>
            <div className="cta-card__actions">
              <Link href="/signup" className="btn btn--primary btn--md">
                Create donor account
                <ArrowRight size={15} />
              </Link>
              <Link
                href="/hospital/register"
                className="btn btn--secondary btn--md"
              >
                Register hospital
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
