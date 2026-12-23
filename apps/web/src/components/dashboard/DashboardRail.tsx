"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  Menu,
  X,
  LogOut,
  type LucideIcon,
} from "lucide-react";
import ThemeToggle from "@/components/shared/ThemeToggle";
import { useAuth } from "@/lib/auth-context";

export interface RailNavItem {
  name: string;
  href: string;
  icon: LucideIcon;
}

export interface RailNavGroup {
  label: string;
  items: RailNavItem[];
}

interface DashboardRailProps {
  variant: "donor" | "hospital";
  groups: RailNavGroup[];
  homeHref: string;
  subtitle: string;
}

export default function DashboardRail({
  variant,
  groups,
  homeHref,
  subtitle,
}: DashboardRailProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    setMobileOpen(false);
    logout();
    router.push("/");
  };

  const renderContent = (mobile = false) => (
    <div className={`app-rail__inner ${mobile ? "app-rail__inner--mobile" : ""}`}>
      <Link href={homeHref} className="app-rail__brand" onClick={() => setMobileOpen(false)}>
        <span className="app-rail__mark app-rail__mark--logo">
          <Image src="/logo.svg" alt="Cruor" width={44} height={44} />
        </span>
        <span className="app-rail__brand-copy">
          <span className="app-rail__brand-name">Cruor</span>
          <span className="app-rail__brand-sub">{subtitle}</span>
        </span>
      </Link>

      <nav className="app-rail__nav" aria-label={subtitle}>
        {groups.map((group) => (
          <div key={group.label} className="app-rail__group">
            <span className="app-rail__group-label">{group.label}</span>
            {group.items.map((item) => {
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`app-rail__item ${
                    isActive ? "app-rail__item--active" : ""
                  }`}
                  onClick={() => setMobileOpen(false)}
                  title={item.name}
                >
                  <span className="app-rail__item-icon">
                    <Icon size={19} />
                  </span>
                  <span className="app-rail__item-label">{item.name}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="app-rail__spacer" />

      <div className="app-rail__footer">
        <div className="app-rail__theme-row">
          <ThemeToggle className="app-rail__theme" />
          <span className="app-rail__item-label">Appearance</span>
        </div>

        <Link
          href={variant === "hospital" ? "/hospital/account" : "/profile"}
          className="app-rail__user"
          onClick={() => setMobileOpen(false)}
        >
          <span className="app-rail__avatar">
            {user?.name?.charAt(0).toUpperCase() ?? "U"}
          </span>
          <span className="app-rail__user-copy">
            <span className="app-rail__user-name">
              {user?.name ?? (variant === "hospital" ? "Hospital" : "Donor")}
            </span>
            <span className="app-rail__user-sub">{user?.email ?? ""}</span>
          </span>
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          className="app-rail__item app-rail__logout"
          title="Logout"
        >
          <span className="app-rail__item-icon">
            <LogOut size={19} />
          </span>
          <span className="app-rail__item-label">Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        className="app-mobile-trigger"
        aria-label="Open navigation"
      >
        <Menu size={18} />
      </button>

      <aside className="app-rail" aria-label={`${subtitle} navigation`}>
        {renderContent()}
      </aside>

      {mobileOpen && (
        <div className="app-drawer">
          <div
            className="app-drawer__backdrop"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="app-drawer__panel">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="app-drawer__close"
              aria-label="Close navigation"
            >
              <X size={18} />
            </button>
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
