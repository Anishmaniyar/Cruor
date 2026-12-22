import api from "@/lib/axios";

export interface HospitalDashboardData {
  hospital: {
    id: string;
    name: string;
    email: string;
    phoneNo: string | null;
    address: string | null;
    registrationId: string;
  };
  appointments: {
    total: number;
    today: number;
    booked: number;
    confirmed: number;
    completed: number;
    cancelled: number;
  };
  donations: {
    total: number;
    completed: number;
    rejected: number;
    lastDonationDate: string | null;
  };
  inventory: {
    totalUnits: number;
    availableUnits: number;
    byBloodGroup: { bloodGroup: string; units: number }[];
  };
  campaigns: {
    active: number;
    registrations: number;
  };
  bloodRequests: {
    pending: number;
    total: number;
  };
  transfers: {
    outgoing: number;
    pending: number;
  };
  notifications: {
    id: string;
    title: string;
    message: string;
    type: string;
    priority: string;
    isRead: boolean;
    createdAt: string;
  }[];
}

interface ApiResponse<T> {
  status?: string;
  message?: string;
  data: T;
}

export const getHospitalDashboard = async (): Promise<HospitalDashboardData> => {
  const response = await api.get<ApiResponse<HospitalDashboardData>>(
    "/hospital/dashboard",
  );
  return response.data.data;
};
