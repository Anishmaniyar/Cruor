import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import { Building2, Droplet } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import ThemeToggle from "@/components/shared/ThemeToggle";

type AuthVariant = "donor" | "hospital";
type AuthMode = "signin" | "signup";

interface AuthShellProps {
  variant: AuthVariant;
  mode: AuthMode;
  children: ReactNode;
}

const COPY: Record<
  AuthVariant,
  {
    portal: string;
    pill: string;
    eyebrow: string;
    headline: [string, string];
    sub: string;
    icon: LucideIcon;
  }
> = {
  donor: {
    portal: "Donor portal",
    pill: "Donor account",
    eyebrow: "For donors",
    headline: ["Give a little.", "Save a life."],
    sub: "Book donations at verified hospitals, join drives near you, and track every drop you've given.",
    icon: Droplet,
  },
  hospital: {
    portal: "Hospital portal",
    pill: "Hospital account",
    eyebrow: "For hospitals",
    headline: ["Steady supply.", "Zero shortages."],
    sub: "Coordinate stock, requests, transfers, and donation drives across your hospital network.",
    icon: Building2,
  },
};

const ROUTES: Record<AuthVariant, Record<AuthMode, string>> = {
  donor: { signin: "/login", signup: "/signup" },
  hospital: { signin: "/hospital/login", signup: "/hospital/register" },
};

const SWITCH_COPY: Record<
  AuthVariant,
  Record<AuthMode, { label: string; linkLabel: string; href: string }>
> = {
  donor: {
    signin: {
      label: "New to Cruor?",
      linkLabel: "Create a donor account",
      href: "/signup",
    },
    signup: {
      label: "Already have an account?",
      linkLabel: "Sign in",
      href: "/login",
    },
  },
  hospital: {
    signin: {
      label: "New hospital?",
      linkLabel: "Register your hospital",
      href: "/hospital/register",
    },
    signup: {
      label: "Already registered?",
      linkLabel: "Sign in",
      href: "/hospital/login",
    },
  },
};

export default function AuthShell({ variant, mode, children }: AuthShellProps) {
  const copy = COPY[variant];
  const routes = ROUTES[variant];
  const switchInfo = SWITCH_COPY[variant][mode];
  const PortalIcon = copy.icon;

  const alt =
    variant === "donor"
      ? {
          href: mode === "signin" ? "/hospital/login" : "/hospital/register",
          label: "Continue to Hospital Portal",
          icon: Building2,
        }
      : {
          href: mode === "signin" ? "/login" : "/signup",
          label: "Continue to Donor Portal",
          icon: Droplet,
        };
  const AltIcon = alt.icon;

  return (
    <main className={`auth-shell auth-shell--${variant}`}>
      <aside className="auth-art">
        <div className="auth-art__halftone" aria-hidden="true" />
        <div className="auth-art__vignette" aria-hidden="true" />

        <div className="auth-art__top">
          <Link href="/" className="auth-brand">
            <span className="auth-brand__mark auth-brand__mark--logo">
              <Image src="/logo.svg" alt="Cruor" width={30} height={30} />
            </span>
            <span className="auth-brand__name">Cruor</span>
          </Link>
          <span className="auth-art__portal">{copy.portal}</span>
        </div>

        <div className="auth-art__bottom">
          <span className="auth-art__eyebrow">{copy.eyebrow}</span>
          <p className="auth-art__headline">
            {copy.headline[0]}
            <span>{copy.headline[1]}</span>
          </p>
          <p className="auth-art__sub">{copy.sub}</p>
        </div>
      </aside>

      <section className="auth-panel">
        <ThemeToggle className="auth-theme" />

        <div className="auth-panel__inner">
          <span className="auth-portal-pill">
            <PortalIcon size={12} />
            {copy.pill}
          </span>

          <nav className="auth-tabs" aria-label="Authentication">
            <Link
              href={routes.signin}
              className={`auth-tab ${mode === "signin" ? "auth-tab--active" : ""}`}
              aria-current={mode === "signin" ? "page" : undefined}
            >
              Sign in
            </Link>
            <Link
              href={routes.signup}
              className={`auth-tab ${mode === "signup" ? "auth-tab--active" : ""}`}
              aria-current={mode === "signup" ? "page" : undefined}
            >
              Sign up
            </Link>
          </nav>

          {children}

          <div className="auth-divider">or</div>

          <Link href={alt.href} className="auth-alt-btn">
            <AltIcon size={15} />
            {alt.label}
          </Link>

          <p className="auth-another">
            {switchInfo.label}{" "}
            <Link href={switchInfo.href}>{switchInfo.linkLabel}</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
