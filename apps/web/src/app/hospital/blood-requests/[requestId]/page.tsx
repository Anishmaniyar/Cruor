"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import RequestInformation from "@/components/hospital/blood-requests/RequestInformation";
import InventoryComparison from "@/components/hospital/blood-requests/InventoryComparison";
import RequestTimeline from "@/components/hospital/blood-requests/RequestTimeline";
import type { RequestStatus } from "@/components/hospital/blood-requests/BloodRequestStatusBadge";
import { getBloodRequestById, acceptBloodRequest, rejectBloodRequest, cancelBloodRequest } from "@/services/bloodRequest.services";
import { getHospitalBloodUnits } from "@/services/bloodUnit.services";
import { useAuth } from "@/lib/auth-context";
import { getErrorMessage } from "@/lib/error";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

function mapStatus(status: string): RequestStatus {
  switch (status) {
    case "OPEN":
      return "Pending";
    case "FULFILLED":
      return "Completed";
    case "CANCELLED":
      return "Rejected";
    case "FAILED":
      return "Rejected";
    default:
      return "Pending";
  }
}

function mapPriority(priority: string): "Normal" | "Urgent" | "Emergency" {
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

export default function BloodRequestDetailsPage() {
  const params = useParams();
  const requestId = params.requestId as string;
  const { user } = useAuth();
  interface RequestDetail {
    id: string;
    requestingHospitalId: string;
    requestingHospital?: { name?: string };
    bloodGroup: string;
    unitsRequired: number;
    priority: string;
    status: string;
    reason?: string | null;
    createdAt: string;
  }

  const [request, setRequest] = useState<RequestDetail | null>(null);
  const [unitsAvailable, setUnitsAvailable] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    let mounted = true;
    getBloodRequestById(requestId)
      .then(async (res) => {
        if (!mounted) return;
        setRequest(res.data);
        // fetch inventory for current hospital
        try {
          const inv = await getHospitalBloodUnits();
          const available = (inv.data?.bloodUnit ?? []).filter(
            (u: { bloodGroup: string; currentStatus: string }) =>
              u.bloodGroup === res.data.bloodGroup && u.currentStatus === "AVAILABLE",
          ).length;
          setUnitsAvailable(available);
        } catch {
          setUnitsAvailable(0);
        }
        setError(null);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(getErrorMessage(err, "Failed to load blood request"));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [requestId]);

  if (loading) {
    return (
      <div className="dash-page flex min-h-[40vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (error || !request) {
    return (
      <div className="dash-page">
        <p className="text-danger">{error ?? "Blood request not found."}</p>
      </div>
    );
  }

  const isOwner = user?.id === request.requestingHospitalId;
  const status = mapStatus(request.status);

  const handleAccept = async () => {
    setActionLoading(true);
    try {
      await acceptBloodRequest(request.id);
      toast.success("Request accepted");
      const refreshed = await getBloodRequestById(request.id);
      setRequest(refreshed.data);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to accept request"));
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    setActionLoading(true);
    try {
      await rejectBloodRequest(request.id);
      toast.success("Request rejected");
      const refreshed = await getBloodRequestById(request.id);
      setRequest(refreshed.data);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to reject request"));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancel = async () => {
    setActionLoading(true);
    try {
      await cancelBloodRequest(request.id);
      toast.success("Request cancelled");
      const refreshed = await getBloodRequestById(request.id);
      setRequest(refreshed.data);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to cancel request"));
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="dash-page space-y-6">
      <Link href="/hospital/blood-requests" className="link-action">
        <ArrowLeft size={14} />
        Back to Blood Requests
      </Link>

      <header className="flex flex-col gap-1">
        <h1 className="page-title">{request.id}</h1>
        <p className="page-description">Review request details and manage status.</p>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <RequestInformation
            request={{
              id: request.id,
              requestingHospital: request.requestingHospital?.name ?? "Unknown Hospital",
              bloodGroup: request.bloodGroup,
              component: "Whole Blood",
              unitsRequested: request.unitsRequired,
              requestedDate: new Date(request.createdAt).toLocaleDateString(),
              priority: mapPriority(request.priority),
              status,
              reason: request.reason ?? undefined,
            }}
          />

          <InventoryComparison
            requested={{
              bloodGroup: request.bloodGroup,
              unitsNeeded: request.unitsRequired,
              unitsAvailable,
            }}
          />

          {request.status === "OPEN" && (
            <Card className="!p-6">
              <h2 className="card-title mb-2">Request Actions</h2>
              <div className="flex flex-wrap gap-3">
                {!isOwner && (
                  <>
                    <Button variant="primary" disabled={actionLoading} onClick={handleAccept}>
                      Accept Request
                    </Button>
                    <Button variant="secondary" disabled={actionLoading} onClick={handleReject}>
                      Reject Request
                    </Button>
                  </>
                )}
                {isOwner && (
                  <Button variant="secondary" disabled={actionLoading} onClick={handleCancel}>
                    Cancel Request
                  </Button>
                )}
              </div>
            </Card>
          )}
        </div>

        <div>
          <RequestTimeline status={status} />
        </div>
      </div>
    </div>
  );
}
