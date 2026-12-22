"use client";

import {
  LayoutDashboard,
  CalendarDays,
  Megaphone,
  Package,
  Droplets,
  ArrowLeftRight,
  Handshake,
  Building2,
} from "lucide-react";
import DashboardRail from "@/components/dashboard/DashboardRail";

const hospitalGroups = [
  {
    label: "Workspace",
    items: [
      { name: "Overview", href: "/hospital/dashboard", icon: LayoutDashboard },
      { name: "Appointments", href: "/hospital/appointments", icon: CalendarDays },
      { name: "Campaigns", href: "/hospital/campaigns", icon: Megaphone },
    ],
  },
  {
    label: "Blood operations",
    items: [
      { name: "Inventory", href: "/hospital/inventory", icon: Package },
      { name: "Blood requests", href: "/hospital/blood-requests", icon: Droplets },
      { name: "Offers", href: "/hospital/offers", icon: Handshake },
      { name: "Blood transfers", href: "/hospital/blood-transfers", icon: ArrowLeftRight },
    ],
  },
  {
    label: "Account",
    items: [{ name: "Hospital account", href: "/hospital/account", icon: Building2 }],
  },
];

export default function HospitalSidebar() {
  return (
    <DashboardRail
      variant="hospital"
      groups={hospitalGroups}
      homeHref="/hospital/dashboard"
      subtitle="Hospital portal"
    />
  );
}
