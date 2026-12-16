import Link from "next/link";
import { ArrowUp, Droplet } from "lucide-react";

const platformLinks = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Appointments", href: "/appointment" },
  { label: "Campaigns", href: "/campaign" },
  { label: "My Donations", href: "/donation" },
  { label: "Profile", href: "/profile" },
];

const serviceLinks = [
  { label: "Blood Donation", href: "#donors" },
  { label: "Blood Requests", href: "#hospitals" },
  { label: "Blood Inventory", href: "#hospitals" },
  { label: "Blood Transfers", href: "#hospitals" },
  { label: "Donation Campaigns", href: "#donors" },
];

const resourceLinks = [
  { label: "How It Works", href: "#how-it-works" },
  { label: "Check Eligibility", href: "#demo" },
  { label: "Donor Features", href: "#donors" },
  { label: "Hospital Features", href: "#hospitals" },
];

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__brand">
          <Link href="/" className="brand">
            <span className="brand__mark">
              <Droplet size={15} />
            </span>
            <span className="brand__name">Cruor</span>
          </Link>
          <p className="site-footer__blurb">
            Blood donation and hospital coordination — donors, appointments,
            drives, inventory, requests and transfers on one calm platform.
          </p>
        </div>

        <div className="site-footer__cols">
          <div className="site-footer__nav">
            <span className="site-footer__nav-title">Platform</span>
            {platformLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="site-footer__nav-link"
              >
                {link.label}
              </a>
            ))}
          </div>
          <div className="site-footer__nav">
            <span className="site-footer__nav-title">Services</span>
            {serviceLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="site-footer__nav-link"
              >
                {link.label}
              </a>
            ))}
          </div>
          <div className="site-footer__nav">
            <span className="site-footer__nav-title">Resources</span>
            {resourceLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="site-footer__nav-link"
              >
                {link.label}
              </a>
            ))}
          </div>
        </div>
      </div>

      <div className="site-footer__bottom">
        <div className="site-footer__meta">
          <span className="site-footer__fine">
            &copy; {new Date().getFullYear()} Cruor. Every drop counts.
          </span>
          <Link href="/login" className="site-footer__nav-link">
            Sign in
          </Link>
          <Link href="/signup" className="site-footer__nav-link">
            Create account
          </Link>
          <a href="#hero" className="site-footer__back">
            Back to top <ArrowUp size={12} />
          </a>
        </div>
        <div className="watermark" aria-hidden="true">
          cruor
        </div>
      </div>
    </footer>
  );
}
