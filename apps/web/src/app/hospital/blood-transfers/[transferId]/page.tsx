"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import TransferInformation from "@/components/hospital/blood-transfers/TransferInformation";
import LinkedRequestCard from "@/components/hospital/blood-transfers/LinkedRequestCard";
import DispatchInformation from "@/components/hospital/blood-transfers/DispatchInformation";
import TransferTimeline from "@/components/hospital/blood-transfers/TransferTimeline";
import type { TransferStatus } from "@/components/hospital/blood-transfers/TransferStatusBadge";
import { getBloodTransferById, updateBloodTransferStatus, cancelBloodTransfer } from "@/services/bloodTransfer.services";
import { getErrorMessage } from "@/lib/error";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

function mapStatus(status: string): TransferStatus {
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

function toBackendStatus(ui: TransferStatus): string {
  switch (ui) {
    case "Preparing":
      return "PENDING";
    case "Dispatched":
      return "DISPATCHED";
    case "Delivered":
      return "RECEIVED";
    case "Completed":
      return "COMPLETED";
    case "Cancelled":
      return "CANCELLED";
    default:
      return "PENDING";
  }
}

export default function TransferDetailsPage() {
  const params = useParams();
  const transferId = params.transferId as string;
  interface TransferDetail {
    id: string;
    status: string;
    sourceHospitalId: string;
    destinationHospital?: { name?: string };
    unitsTransferred?: number;
    createdAt: string;
    dispatchedAt?: string | null;
    receivedAt?: string | null;
    bloodRequest?: {
      id: string;
      bloodGroup?: string;
      unitsRequired?: number;
    };
    bloodUnits?: Array<{ bloodUnit?: { componentType?: string } }>;
  }

  const [transfer, setTransfer] = useState<TransferDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    let mounted = true;
    getBloodTransferById(transferId)
      .then((res) => {
        if (!mounted) return;
        setTransfer(res.data);
        setError(null);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(getErrorMessage(err, "Failed to load transfer"));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [transferId]);

  if (loading) {
    return (
      <div className="dash-page flex min-h-[40vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (error || !transfer) {
    return (
      <div className="dash-page">
        <p className="text-danger">{error ?? "Transfer not found."}</p>
      </div>
    );
  }

  const status = mapStatus(transfer.status);
  const linkedRequest = transfer.bloodRequest
    ? {
        requestId: transfer.bloodRequest.id,
        requestingHospital: transfer.destinationHospital?.name ?? "Unknown",
        unitsRequested: transfer.bloodRequest.unitsRequired ?? transfer.unitsTransferred ?? 0,
        priority: "Normal" as const,
      }
    : null;

  const refresh = async () => {
    const res = await getBloodTransferById(transferId);
    setTransfer(res.data);
  };

  const handleUpdate = async (newStatus: TransferStatus) => {
    setActionLoading(true);
    try {
      if (newStatus === "Cancelled") {
        await cancelBloodTransfer(transfer.id);
      } else {
        await updateBloodTransferStatus(transfer.id, toBackendStatus(newStatus));
      }
      toast.success("Transfer updated");
      await refresh();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to update transfer"));
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="dash-page space-y-6">
      <Link href="/hospital/blood-transfers" className="link-action">
        <ArrowLeft size={14} />
        Back to Blood Transfers
      </Link>

      <header className="flex flex-col gap-1">
        <h1 className="page-title">Transfer Details</h1>
        <p className="page-description">Track blood transfer progress and manage logistics.</p>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <TransferInformation
            transfer={{
              id: transfer.id,
              bloodGroup: transfer.bloodRequest?.bloodGroup ?? "N/A",
              component: transfer.bloodUnits?.[0]?.bloodUnit?.componentType ?? "Whole Blood",
              units: transfer.unitsTransferred ?? 0,
              destinationHospital: transfer.destinationHospital?.name ?? "Unknown Hospital",
              transferDate: new Date(transfer.createdAt).toLocaleDateString(),
              status,
            }}
          />
          {linkedRequest && <LinkedRequestCard request={linkedRequest} />}
          <DispatchInformation
            status={status}
            preparedDate={transfer.dispatchedAt ? new Date(transfer.dispatchedAt).toLocaleString() : undefined}
            dispatchedDate={transfer.dispatchedAt ? new Date(transfer.dispatchedAt).toLocaleString() : undefined}
            expectedDelivery={undefined}
            deliveredDate={transfer.receivedAt ? new Date(transfer.receivedAt).toLocaleString() : undefined}
          />

          <Card className="!p-6">
            <h2 className="card-title mb-2">Transfer Actions</h2>
            <div className="flex flex-wrap gap-3">
              {status === "Preparing" && (
                <>
                  <Button variant="primary" disabled={actionLoading} onClick={() => handleUpdate("Dispatched")}>
                    Dispatch Transfer
                  </Button>
                  <Button variant="secondary" disabled={actionLoading} onClick={() => handleUpdate("Cancelled")}>
                    Cancel Transfer
                  </Button>
                </>
              )}
              {status === "Dispatched" && (
                <Button variant="primary" disabled={actionLoading} onClick={() => handleUpdate("Delivered")}>
                  Mark Received
                </Button>
              )}
              {status === "Delivered" && (
                <Button variant="primary" disabled={actionLoading} onClick={() => handleUpdate("Completed")}>
                  Complete Transfer
                </Button>
              )}
              {(status === "Completed" || status === "Cancelled") && (
                <p className="text-sm text-text-secondary">
                  {status === "Completed" ? "This transfer has been completed." : "This transfer has been cancelled."}
                </p>
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <TransferTimeline status={status} />
        </div>
      </div>
    </div>
  );
}
