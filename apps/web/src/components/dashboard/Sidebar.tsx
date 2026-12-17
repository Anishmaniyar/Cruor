"use client";

import {
  LayoutDashboard,
  CalendarDays,
  Megaphone,
  HeartHandshake,
  User,
} from "lucide-react";
import DashboardRail from "./DashboardRail";

const donorGroups = [
  {
    label: "Workspace",
    items: [
      { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
      { name: "Appointments", href: "/appointment", icon: CalendarDays },
      { name: "Campaigns", href: "/campaign", icon: Megaphone },
      { name: "Donations", href: "/donation", icon: HeartHandshake },
    ],
  },
  {
    label: "Account",
    items: [{ name: "Profile", href: "/profile", icon: User }],
  },
];

export default function Sidebar() {
  return (
    <DashboardRail
      variant="donor"
      groups={donorGroups}
      homeHref="/dashboard"
      subtitle="Donor workspace"
    />
  );
}
