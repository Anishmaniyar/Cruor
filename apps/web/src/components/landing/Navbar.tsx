"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Menu, X } from "lucide-react";
import ThemeToggle from "@/components/shared/ThemeToggle";

const NAV_LINKS = [
  { label: "How It Works", href: "#how-it-works" },
  { label: "For Donors", href: "#donors" },
  { label: "For Hospitals", href: "#hospitals" },
  { label: "Features", href: "#features" },
  { label: "About", href: "#about" },
];

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  return (
    <header className="public-header">
      <div className="public-header__inner">
        <Link href="/" className="brand" onClick={() => setMobileOpen(false)}>
          <span className="brand__mark brand__mark--logo">
            <Image src="/logo.svg" alt="Cruor" width={30} height={30} />
          </span>
          <span className="brand__text">
            <span className="brand__name">Cruor</span>
            <span className="brand__tag">Every Drop Counts</span>
          </span>
        </Link>

        <nav className="public-nav" aria-label="Primary">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href} className="public-nav__link">
              {link.label}
            </a>
          ))}
        </nav>

        <div className="public-actions">
          <ThemeToggle className="h-9 w-9" />
          <Link href="/login" className="btn btn--ghost btn--sm public-actions__link public-signin">
            Sign in
          </Link>
          <Link href="/signup" className="btn btn--primary btn--sm public-actions__link">
            Get started
          </Link>
          <button
            type="button"
            className="icon-btn public-menu-btn"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            aria-controls="public-mobile-menu"
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div id="public-mobile-menu" className="public-mobile">
          <nav className="public-mobile__nav" aria-label="Mobile">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="public-mobile__link"
                onClick={() => setMobileOpen(false)}
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="public-mobile__actions">
            <Link
              href="/login"
              className="btn btn--secondary btn--md btn--block public-signin"
              onClick={() => setMobileOpen(false)}
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="btn btn--primary btn--md btn--block"
              onClick={() => setMobileOpen(false)}
            >
              Get started
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
