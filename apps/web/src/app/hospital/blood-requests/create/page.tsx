"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { createBloodRequest } from "@/services/bloodRequest.services";
import { getErrorMessage } from "@/lib/error";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export default function CreateBloodRequestPage() {
  const router = useRouter();
  const [bloodGroup, setBloodGroup] = useState("O+");
  const [unitsRequired, setUnitsRequired] = useState(1);
  const [priority, setPriority] = useState("MEDIUM");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await createBloodRequest({
        bloodGroup,
        unitsRequired: Number(unitsRequired),
        priority,
        reason,
      });
      toast.success("Blood request created");
      router.push("/hospital/blood-requests");
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to create blood request"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 p-6 lg:p-8">
      <Link href="/hospital/blood-requests" className="link-action">
        <ArrowLeft size={14} />
        Back to Blood Requests
      </Link>

      <header className="flex flex-col gap-1">
        <h1 className="page-title">Create Blood Request</h1>
        <p className="page-description">Request blood from other hospitals in the network.</p>
      </header>

      <Card className="!p-6 max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">Blood Group</label>
            <select
              value={bloodGroup}
              onChange={(e) => setBloodGroup(e.target.value)}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
            >
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Units Required</label>
            <Input
              type="number"
              min={1}
              value={unitsRequired}
              onChange={(e) => setUnitsRequired(Number(e.target.value))}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="CRITICAL">Critical</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Reason</label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              rows={4}
              required
            />
          </div>

          <Button type="submit" variant="primary" disabled={loading}>
            {loading ? "Creating..." : "Create Request"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
