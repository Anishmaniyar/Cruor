"use client";

import { useState, useEffect, useMemo } from "react";
import BloodTransfersHeader from "@/components/hospital/blood-transfers/BloodTransfersHeader";
import BloodTransferFilters from "@/components/hospital/blood-transfers/BloodTransferFilters";
import BloodTransferTable from "@/components/hospital/blood-transfers/BloodTransferTable";
import EmptyTransferState from "@/components/hospital/blood-transfers/EmptyTransferState";
import type { BloodTransfer } from "@/components/hospital/blood-transfers/BloodTransferTable";
import {
  getSentBloodTransfers,
  getReceivedBloodTransfers,
} from "@/services/bloodTransfer.services";
import { getErrorMessage } from "@/lib/error";

type TransferStatus = BloodTransfer["status"];

function mapTransferStatus(status: string): TransferStatus {
  switch (status) {
    case "PENDING":
      return "Preparing";
    case "DISPATCHED":
      return "Dispatched";
    case "RECEIVED":
      return "Delivered";
    case "COMPLETED":
      return "Completed";
    case "CANCELLED":
      return "Cancelled";
    default:
      return "Preparing";
  }
}

export default function BloodTransfersPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [tab, setTab] = useState<"sent" | "received">("sent");
  const [sentTransfers, setSentTransfers] = useState<BloodTransfer[]>([]);
  const [receivedTransfers, setReceivedTransfers] = useState<BloodTransfer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    type TransferRow = {
      id: string;
      destinationHospital?: { name?: string };
      sourceHospital?: { name?: string };
      bloodRequest?: { bloodGroup?: string; unitsRequired?: number };
      bloodUnits?: Array<{ bloodUnit?: { componentType?: string } }>;
      unitsTransferred?: number;
      status: string;
      createdAt: string;
    };

    const toRow = (t: TransferRow, hospital: string): BloodTransfer => ({
      id: t.id,
      destinationHospital: hospital,
      bloodGroup: t.bloodRequest?.bloodGroup ?? "N/A",
      component: t.bloodUnits?.[0]?.bloodUnit?.componentType ?? "Whole Blood",
      units: t.unitsTransferred ?? t.bloodRequest?.unitsRequired ?? 0,
      transferDate: new Date(t.createdAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
      status: mapTransferStatus(t.status),
    });

    Promise.all([getSentBloodTransfers(), getReceivedBloodTransfers()])
      .then(([sentRes, receivedRes]) => {
        if (!mounted) return;
        setSentTransfers(
          (sentRes.data ?? []).map((t) =>
            toRow(t, t.destinationHospital?.name ?? "Unknown Hospital"),
          ),
        );
        setReceivedTransfers(
          (receivedRes.data ?? []).map((t) =>
            toRow(t, t.sourceHospital?.name ?? "Unknown Hospital"),
          ),
        );
        setError(null);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(getErrorMessage(err, "Failed to load blood transfers"));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const transfers = tab === "sent" ? sentTransfers : receivedTransfers;

  const filteredTransfers = useMemo(() => {
    return transfers.filter((t) => {
      const matchesSearch =
        searchQuery === "" ||
        t.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.destinationHospital.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.bloodGroup.toLowerCase().includes(searchQuery.toLowerCase());

      let matchesFilter = true;
      switch (activeFilter) {
        case "preparing":
          matchesFilter = t.status === "Preparing";
          break;
        case "dispatched":
          matchesFilter = t.status === "Dispatched";
          break;
        case "delivered":
          matchesFilter = t.status === "Delivered";
          break;
        case "completed":
          matchesFilter = t.status === "Completed";
          break;
        case "cancelled":
          matchesFilter = t.status === "Cancelled";
          break;
        case "O+":
          matchesFilter = t.bloodGroup === "O+";
          break;
        case "A+":
          matchesFilter = t.bloodGroup === "A+";
          break;
        case "B+":
          matchesFilter = t.bloodGroup === "B+";
          break;
        default:
          matchesFilter = true;
      }

      return matchesSearch && matchesFilter;
    });
  }, [searchQuery, activeFilter, transfers]);

  const stats = useMemo(
    () => ({
      active: transfers.filter(
        (t) => t.status === "Dispatched" || t.status === "Preparing",
      ).length,
      preparing: transfers.filter((t) => t.status === "Preparing").length,
      inTransit: transfers.filter((t) => t.status === "Dispatched").length,
      completedToday: transfers.filter(
        (t) =>
          t.status === "Completed" &&
          t.transferDate ===
            new Date().toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            }),
      ).length,
    }),
    [transfers],
  );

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
      <BloodTransfersHeader stats={stats} />

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setTab("sent")}
          className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
            tab === "sent"
              ? "bg-primary text-primary-foreground"
              : "border border-border bg-surface text-text-secondary hover:text-text-primary"
          }`}
        >
          Sent Transfers ({sentTransfers.length})
        </button>
        <button
          onClick={() => setTab("received")}
          className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
            tab === "received"
              ? "bg-primary text-primary-foreground"
              : "border border-border bg-surface text-text-secondary hover:text-text-primary"
          }`}
        >
          Received Transfers ({receivedTransfers.length})
        </button>
      </div>

      <BloodTransferFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        activeFilter={activeFilter}
        onFilterChange={setActiveFilter}
      />

      {filteredTransfers.length === 0 ? (
        <EmptyTransferState />
      ) : (
        <BloodTransferTable transfers={filteredTransfers} />
      )}
    </div>
  );
}
