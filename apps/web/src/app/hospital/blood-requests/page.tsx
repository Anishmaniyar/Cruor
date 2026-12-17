"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import BloodRequestsHeader from "@/components/hospital/blood-requests/BloodRequestsHeader";
import BloodRequestFilters from "@/components/hospital/blood-requests/BloodRequestFilters";
import BloodRequestTable from "@/components/hospital/blood-requests/BloodRequestTable";
import EmptyRequestState from "@/components/hospital/blood-requests/EmptyRequestState";
import type { BloodRequest } from "@/components/hospital/blood-requests/BloodRequestTable";
import { getAvailableBloodRequests } from "@/services/bloodRequest.services";
import { getErrorMessage } from "@/lib/error";


function mapStatus(status: string): BloodRequest["status"] {
  switch (status) {
    case "OPEN":
      return "Pending";
    case "FULFILLED":
      return "Accepted";
    case "CANCELLED":
      return "Rejected";
    case "FAILED":
      return "Rejected";
    default:
      return "Pending";
  }
}

function mapPriority(priority: string): BloodRequest["priority"] {
  switch (priority) {
    case "LOW":
      return "Normal";
    case "MEDIUM":
      return "Urgent";
    case "HIGH":
    case "CRITICAL":
      return "Emergency";
    default:
      return "Normal";
  }
}

export default function BloodRequestsPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [requests, setRequests] = useState<BloodRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    getAvailableBloodRequests()
      .then((res) => {
        if (!mounted) return;
        const mapped: BloodRequest[] = (res.data ?? []).map((r) => ({
          id: r.id,
          requestingHospital: r.requestingHospital?.name ?? "Unknown Hospital",
          bloodGroup: r.bloodGroup,
          component: "Whole Blood",
          unitsRequested: r.unitsRequired,
          priority: mapPriority(r.priority),
          status: mapStatus(r.status),
        }));
        setRequests(mapped);
        setError(null);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(getErrorMessage(err, "Failed to load blood requests"));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const filteredRequests = useMemo(() => {
    let filtered = requests;

    if (activeFilter !== "all") {
      const statusMap: Record<string, string> = {
        pending: "Pending",
        accepted: "Accepted",
        rejected: "Rejected",
        completed: "Completed",
      };
      const priorityMap: Record<string, string> = {
        normal: "Normal",
        urgent: "Urgent",
        emergency: "Emergency",
      };

      if (statusMap[activeFilter]) {
        filtered = filtered.filter((r) => r.status === statusMap[activeFilter]);
      } else if (priorityMap[activeFilter]) {
        filtered = filtered.filter((r) => r.priority === priorityMap[activeFilter]);
      } else {
        filtered = filtered.filter((r) => r.bloodGroup === activeFilter);
      }
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (r) =>
          r.id.toLowerCase().includes(query) ||
          r.requestingHospital.toLowerCase().includes(query),
      );
    }

    return filtered;
  }, [searchQuery, activeFilter, requests]);

  if (loading) {
    return (
      <div className="dash-page flex min-h-[40vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="dash-page">
        <p className="text-danger">{error}</p>
      </div>
    );
  }

  return (
    <div className="dash-page space-y-6">
      <div className="flex items-center justify-between">
        <BloodRequestsHeader />
        <Link href="/hospital/blood-requests/create" className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90">
          Create Request
        </Link>
      </div>

      <BloodRequestFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        activeFilter={activeFilter}
        onFilterChange={setActiveFilter}
      />

      {filteredRequests.length > 0 ? (
        <BloodRequestTable requests={filteredRequests} />
      ) : (
        <EmptyRequestState />
      )}
    </div>
  );
}
