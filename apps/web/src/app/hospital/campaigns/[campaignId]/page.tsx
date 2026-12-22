"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import CampaignInformation from "@/components/hospital/campaigns/CampaignInformation";
import RegistrationSummary from "@/components/hospital/campaigns/RegistrationSummary";
import RegisteredDonorsTable from "@/components/hospital/campaigns/RegisteredDonorsTable";
import CampaignTimeline from "@/components/hospital/campaigns/CampaignTimeline";
import { Button } from "@/components/ui/button";
import type { CampaignStatus } from "@/components/hospital/campaigns/CampaignStatusBadge";
import type { CampaignDonor } from "@/components/hospital/campaigns/RegisteredDonorsTable";

import { toast } from "sonner";
import {
  getHospitalCampaignById,
  getCampaignRegistrations,
  cancelCampaign,
  completeCampaign,
} from "@/services/campaign.services";
import { recordCampaignDonation } from "@/services/donation.services";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  displayCampaignStatus,
  formatCampaignDate,
  formatCampaignTime,
  type CampaignBackend,
  type CampaignRegistrationDonor,
} from "@/lib/campaign-utils";
import { getErrorMessage } from "@/lib/error";

export default function CampaignDetailsPage() {
  const params = useParams();
  const campaignId = params.campaignId as string;

  const [campaign, setCampaign] = useState<CampaignBackend | null>(null);
  const [donors, setDonors] = useState<CampaignDonor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [recordingRegistrationId, setRecordingRegistrationId] = useState<string | null>(null);
  const [recordingDonorName, setRecordingDonorName] = useState("");
  const [campaignDonationDate, setCampaignDonationDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [campaignDonationBloodGroup, setCampaignDonationBloodGroup] = useState("O+");
  const [campaignDonationVolume, setCampaignDonationVolume] = useState(450);
  const [campaignDonationStatus, setCampaignDonationStatus] = useState<
    "COMPLETED" | "REJECTED"
  >("COMPLETED");
  const [submittingCampaignDonation, setSubmittingCampaignDonation] = useState(false);

  const loadCampaign = useCallback(async () => {
    const [campaignResponse, registrationsResponse] = await Promise.all([
      getHospitalCampaignById(campaignId),
      getCampaignRegistrations(campaignId),
    ]);

    setCampaign(campaignResponse.data);

    const registrations: CampaignRegistrationDonor[] =
      registrationsResponse.data?.allRegistrations ?? [];
    setDonors(
      registrations.map((r) => ({
        ...r.user,
        registrationId: r.id,
        registeredAt: r.registeredAt,
      })),
    );
    setError(null);
  }, [campaignId]);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      getHospitalCampaignById(campaignId),
      getCampaignRegistrations(campaignId),
    ])
      .then(([campaignResponse, registrationsResponse]) => {
        if (!cancelled) {
          setCampaign(campaignResponse.data);

          const registrations: CampaignRegistrationDonor[] =
            registrationsResponse.data?.allRegistrations ?? [];
          setDonors(
            registrations.map((r) => ({
              ...r.user,
              registrationId: r.id,
              registeredAt: r.registeredAt,
            })),
          );
          setError(null);
        }
      })
      .catch((e) => {
        if (!cancelled) setError(getErrorMessage(e, "Failed to load campaign"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [campaignId]);

  const handleRetry = () => {
    setLoading(true);
    loadCampaign()
      .catch((e) => setError(getErrorMessage(e, "Failed to load campaign")))
      .finally(() => setLoading(false));
  };

  const handleCancel = async () => {
    if (!campaign) return;
    try {
      const response = await cancelCampaign(campaign.id);
      setCampaign(response.data.campaign);
      toast.success("Campaign cancelled successfully");
    } catch (e) {
      toast.error(getErrorMessage(e, "Failed to cancel campaign"));
    }
  };

  const handleComplete = async () => {
    if (!campaign) return;
    try {
      const response = await completeCampaign(campaign.id);
      setCampaign(response.data.campaign);
      toast.success("Campaign completed successfully");
    } catch (e) {
      toast.error(getErrorMessage(e, "Failed to complete campaign"));
    }
  };

  const handleRecordDonor = (registrationId: string, donorName: string) => {
    setRecordingRegistrationId(registrationId);
    setRecordingDonorName(donorName);
    if (campaign) {
      // default blood group from donor? keep O+
    }
  };

  const handleSubmitCampaignDonation = async () => {
    if (!recordingRegistrationId) return;
    setSubmittingCampaignDonation(true);
    try {
      await recordCampaignDonation(recordingRegistrationId, {
        donationDate: campaignDonationDate,
        bloodGroup: campaignDonationBloodGroup,
        volume: campaignDonationVolume,
        status: campaignDonationStatus,
      });
      setRecordingRegistrationId(null);
      await loadCampaign();
      toast.success("Donation recorded successfully");
    } catch (e) {
      toast.error(getErrorMessage(e, "Failed to record donation"));
    } finally {
      setSubmittingCampaignDonation(false);
    }
  };

  if (loading) {
    return (
      <div className="dash-page flex min-h-[50vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (error || !campaign) {
    return (
      <div className="dash-page space-y-6">
        <Link href="/hospital/campaigns" className="link-action">
          <ArrowLeft size={14} />
          Back to Campaigns
        </Link>
        <div className="rounded-2xl border border-border bg-surface p-8 text-center">
          <p className="text-sm text-text-secondary">
            {error ?? "Campaign not found."}
          </p>
          <Button variant="secondary" size="sm" className="mt-4" onClick={handleRetry}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const status: CampaignStatus = displayCampaignStatus(campaign.status);

  return (
    <div className="dash-page space-y-6">
      <Link href="/hospital/campaigns" className="link-action">
        <ArrowLeft size={14} />
        Back to Campaigns
      </Link>

      <header className="flex flex-col gap-1">
        <h1 className="page-title">{campaign.campName}</h1>
        <p className="page-description">
          Manage campaign details and view registered donors.
        </p>
      </header>

      {status === "Active" && (
        <div className="flex flex-wrap gap-3">
          <Button variant="primary" onClick={handleComplete}>
            Complete Campaign
          </Button>
          <Button variant="secondary" onClick={handleCancel}>
            Cancel Campaign
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left Column */}
        <div className="space-y-6 lg:col-span-2">
          <CampaignInformation
            campaign={{
              name: campaign.campName,
              description: campaign.description,
              date: formatCampaignDate(campaign.campaignDate),
              startTime: formatCampaignTime(campaign.startTime),
              endTime: formatCampaignTime(campaign.endTime),
              location: campaign.address,
              status,
            }}
          />

          <RegistrationSummary
            totalRegistered={donors.length}
            targetDonors={campaign.targetDonors}
          />

          <RegisteredDonorsTable donors={donors} onRecord={handleRecordDonor} />

          {recordingRegistrationId && (
            <div className="rounded-2xl border border-border bg-surface p-6 space-y-4">
              <h2 className="card-title">
                Record Donation for {recordingDonorName}
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="campDonationDate">Donation date</Label>
                  <Input
                    id="campDonationDate"
                    type="date"
                    value={campaignDonationDate}
                    onChange={(e) => setCampaignDonationDate(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="campBloodGroup">Blood group</Label>
                  <select
                    id="campBloodGroup"
                    value={campaignDonationBloodGroup}
                    onChange={(e) => setCampaignDonationBloodGroup(e.target.value)}
                    className="w-full rounded-2xl border border-border bg-input/50 px-3 py-2 text-sm"
                  >
                    {["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"].map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label htmlFor="campVolume">Volume (ml)</Label>
                  <Input
                    id="campVolume"
                    type="number"
                    value={campaignDonationVolume}
                    onChange={(e) =>
                      setCampaignDonationVolume(Number(e.target.value))
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="campStatus">Status</Label>
                  <select
                    id="campStatus"
                    value={campaignDonationStatus}
                    onChange={(e) =>
                      setCampaignDonationStatus(
                        e.target.value as "COMPLETED" | "REJECTED",
                      )
                    }
                    className="w-full rounded-2xl border border-border bg-input/50 px-3 py-2 text-sm"
                  >
                    <option value="COMPLETED">Completed</option>
                    <option value="REJECTED">Rejected</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-3">
                <Button
                  variant="primary"
                  disabled={submittingCampaignDonation}
                  onClick={handleSubmitCampaignDonation}
                >
                  {submittingCampaignDonation ? "Saving..." : "Save Donation"}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setRecordingRegistrationId(null)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Right Column */}
        <div>
          <CampaignTimeline status={status} />
        </div>
      </div>
    </div>
  );
}
