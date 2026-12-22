import api from "@/lib/axios";

/* ─── Types ─── */

export interface BloodTransfer {
  id: string;
  requestId: string;
  sourceHospitalId: string;
  destinationHospitalId: string;
  unitsTransferred: number;
  status: string;
  dispatchedAt: string | null;
  receivedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  sourceHospital?: { id: string; name: string };
  destinationHospital?: { id: string; name: string };
}

interface ApiResponse<T> {
  status: string;
  message?: string;
  data: T;
  results?: number;
}

/* ─── Blood Transfer APIs ─── */

export const getSentBloodTransfers = async () => {
  const response = await api.get<ApiResponse<BloodTransfer[]>>(
    "/blood-transfers/sent",
  );
  return response.data;
};

export const getReceivedBloodTransfers = async () => {
  const response = await api.get<ApiResponse<BloodTransfer[]>>(
    "/blood-transfers/received",
  );
  return response.data;
};

export const getBloodTransferById = async (id: string) => {
  const response = await api.get<ApiResponse<BloodTransfer>>(
    `/blood-transfers/${id}`,
  );
  return response.data;
};

export const createBloodTransfer = async (requestId: string) => {
  const response = await api.post<ApiResponse<BloodTransfer>>(
    "/blood-transfers",
    { requestId },
  );
  return response.data;
};

export const updateBloodTransferStatus = async (
  id: string,
  status: string,
) => {
  const response = await api.patch<ApiResponse<BloodTransfer>>(
    `/blood-transfers/${id}/status`,
    { status },
  );
  return response.data;
};

export const cancelBloodTransfer = async (id: string) => {
  const response = await api.patch<ApiResponse<BloodTransfer>>(
    `/blood-transfers/${id}/cancel`,
  );
  return response.data;
};
