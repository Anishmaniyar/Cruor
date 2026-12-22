"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  getIncomingOffers,
  getOutgoingOffers,
  type BloodRequestOffer,
} from "@/services/bloodRequest.services";
import { getErrorMessage } from "@/lib/error";

const statusStyles: Record<string, string> = {
  ACCEPTED: "bg-success/10 text-success",
  REJECTED: "bg-danger/10 text-danger",
  DECLINED: "bg-surface-hover text-text-muted",
};

function OffersTable({ offers, incoming }: { offers: BloodRequestOffer[]; incoming: boolean }) {
  if (offers.length === 0) {
    return (
      <Card className="!p-8 text-center text-sm text-text-secondary">
        {incoming
          ? "No incoming offers yet. Offers appear when other hospitals accept your requests."
          : "You have not made any offers yet. Accept a request to send an offer."}
      </Card>
    );
  }

  return (
    <Card className="!p-0 overflow-hidden">
      <table className="w-full min-w-[760px]">
        <thead>
          <tr className="border-b border-border bg-surface-secondary">
            <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-text-muted">
              Request
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-text-muted">
              {incoming ? "Offering hospital" : "Requesting hospital"}
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-text-muted">
              Blood group
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-text-muted">
              Units
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-text-muted">
              Status
            </th>
            <th className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-text-muted">
              Actions
            </th>
          </tr>
        </thead>
        <tbody>
          {offers.map((offer) => (
            <tr
              key={offer.id}
              className="border-b border-border transition-colors hover:bg-surface-hover"
            >
              <td className="px-6 py-4">
                <span className="text-xs font-mono text-text-muted">
                  {offer.bloodRequestId.slice(0, 8).toUpperCase()}
                </span>
              </td>
              <td className="px-6 py-4 text-sm text-text-primary">
                {incoming
                  ? offer.respondingHospital?.name ?? "Unknown Hospital"
                  : `Request ${offer.bloodRequestId.slice(0, 8).toUpperCase()}`}
              </td>
              <td className="px-6 py-4 text-sm font-semibold text-text-primary">
                {offer.bloodRequest?.bloodGroup ?? "—"}
              </td>
              <td className="px-6 py-4 text-sm text-text-secondary">
                {offer.bloodRequest?.unitsRequired ?? "—"}
              </td>
              <td className="px-6 py-4">
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                    statusStyles[offer.status] ?? "bg-surface-hover text-text-muted"
                  }`}
                >
                  {offer.status}
                </span>
              </td>
              <td className="px-6 py-4 text-right">
                <Link href={`/hospital/blood-requests/${offer.bloodRequestId}`}>
                  <Button variant="ghost" size="xs" className="gap-1.5">
                    View Request
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

export default function OffersPage() {
  const [tab, setTab] = useState<"incoming" | "outgoing">("incoming");
  const [incoming, setIncoming] = useState<BloodRequestOffer[]>([]);
  const [outgoing, setOutgoing] = useState<BloodRequestOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    Promise.all([getIncomingOffers(), getOutgoingOffers()])
      .then(([incomingRes, outgoingRes]) => {
        if (!mounted) return;
        setIncoming(incomingRes.data ?? []);
        setOutgoing(outgoingRes.data ?? []);
        setError(null);
      })
      .catch((err) => {
        if (mounted) setError(getErrorMessage(err, "Failed to load offers"));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const offers = useMemo(
    () => (tab === "incoming" ? incoming : outgoing),
    [tab, incoming, outgoing],
  );

  if (loading) {
    return (
      <div className="dash-page flex min-h-[40vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="dash-page space-y-6">
      <header className="flex flex-col gap-1">
        <h1 className="page-title">Offers</h1>
        <p className="page-description">
          Review offers on your requests and track the offers you sent.
        </p>
      </header>

      {error && <p className="text-sm text-danger">{error}</p>}

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setTab("incoming")}
          className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
            tab === "incoming"
              ? "bg-primary text-primary-foreground"
              : "border border-border bg-surface text-text-secondary hover:text-text-primary"
          }`}
        >
          Incoming Offers ({incoming.length})
        </button>
        <button
          onClick={() => setTab("outgoing")}
          className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
            tab === "outgoing"
              ? "bg-primary text-primary-foreground"
              : "border border-border bg-surface text-text-secondary hover:text-text-primary"
          }`}
        >
          Outgoing Offers ({outgoing.length})
        </button>
      </div>

      <OffersTable offers={offers} incoming={tab === "incoming"} />
    </div>
  );
}
