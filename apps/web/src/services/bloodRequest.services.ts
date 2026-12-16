import api from "@/lib/axios";

/* ─── Types ─── */

export interface BloodRequestResponse {
  id: string;
  bloodRequestId: string;
  respondingHospitalId: string;
  status: string;
  createdAt: string;
  respondingHospital?: { id: string; name: string };
}

export interface BloodRequest {
  id: string;
  requestingHospitalId: string;
  bloodGroup: string;
  unitsRequired: number;
  priority: string;
  reason: string | null;
  status: string;
  createdAt: string;
  requestingHospital?: { id: string; name: string; address?: string | null };
  responses?: BloodRequestResponse[];
}

interface ApiResponse<T> {
  status: string;
  message?: string;
  data: T;
  results?: number;
}

/* ─── Blood Request APIs ─── */

export const getMyBloodRequests = async () => {
  const response = await api.get<ApiResponse<BloodRequest[]>>(
    "/blood-requests/my",
  );
  return response.data;
};

export const getAvailableBloodRequests = async () => {
  const response = await api.get<ApiResponse<BloodRequest[]>>(
    "/blood-requests/available",
  );
  return response.data;
};

export const getBloodRequestById = async (id: string) => {
  const response = await api.get<ApiResponse<BloodRequest>>(
    `/blood-requests/${id}`,
  );
  return response.data;
};

export const createBloodRequest = async (data: {
  bloodGroup: string;
  unitsRequired: number;
  priority: string;
  reason?: string;
}) => {
  const response = await api.post<ApiResponse<{ bloodRequestData: BloodRequest }>>(
    "/blood-requests",
    data,
  );
  return response.data;
};

export const acceptBloodRequest = async (id: string) => {
  const response = await api.post<ApiResponse<BloodRequestResponse>>(
    `/blood-requests/${id}/accept`,
  );
  return response.data;
};

export const rejectBloodRequest = async (id: string) => {
  const response = await api.post<ApiResponse<BloodRequestResponse>>(
    `/blood-requests/${id}/reject`,
  );
  return response.data;
};

export const cancelBloodRequest = async (id: string) => {
  const response = await api.patch<ApiResponse<BloodRequest>>(
    `/blood-requests/${id}/cancel`,
  );
  return response.data;
};

export const getBloodRequestResponses = async (id: string) => {
  const response = await api.get<ApiResponse<BloodRequestResponse[]>>(
    `/blood-requests/${id}/responses`,
  );
  return response.data;
};

export const selectBloodRequestOffer = async (
  requestId: string,
  responseId: string,
) => {
  const response = await api.post<ApiResponse<unknown>>(
    `/blood-requests/${requestId}/select-offer/${responseId}`,
  );
  return response.data;
};
