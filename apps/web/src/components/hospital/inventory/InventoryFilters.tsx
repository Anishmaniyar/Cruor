"use client";

import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  BLOOD_GROUPS,
  BLOOD_UNIT_STATUSES,
  BLOOD_UNIT_STATUS_DISPLAY,
} from "@/lib/blood-unit-utils";

interface InventoryFiltersProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  activeFilter: string;
  onFilterChange: (value: string) => void;
  selectedBloodGroup: string;
  onBloodGroupChange: (value: string) => void;
}

const filterOptions = [
  { label: "All", value: "all" },
  ...BLOOD_UNIT_STATUSES.map((status) => ({
    label: BLOOD_UNIT_STATUS_DISPLAY[status],
    value: status,
  })),
];

export default function InventoryFilters({
  searchQuery,
  onSearchChange,
  activeFilter,
  onFilterChange,
  selectedBloodGroup,
  onBloodGroupChange,
}: InventoryFiltersProps) {
  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto">
        <div className="relative w-full lg:w-72">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted pointer-events-none" />
          <Input
            placeholder="Search by blood group, component, location or donor..."
            className="pl-10"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>

        <select
          aria-label="Filter by blood group"
          value={selectedBloodGroup}
          onChange={(e) => onBloodGroupChange(e.target.value)}
          className="h-10 rounded-lg border border-border bg-surface px-3 text-sm text-text-primary outline-none transition-all focus:border-border-light focus:ring-2 focus:ring-ring/40"
        >
          <option value="all">All blood groups</option>
          {BLOOD_GROUPS.map((group) => (
            <option key={group} value={group}>
              {group}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap gap-2">
        {filterOptions.map((option) => (
          <button
            key={option.value}
            onClick={() => onFilterChange(option.value)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-200 ${
              activeFilter === option.value
                ? "bg-primary text-primary-foreground"
                : "bg-surface text-text-secondary border border-border hover:border-border-light hover:text-text-primary"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
