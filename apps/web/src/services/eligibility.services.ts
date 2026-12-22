import api from "@/lib/axios";

export interface EligibilityResult {
  eligible: boolean;
  nextEligibleDate: string | null;
  reasons: string[];
}

interface ApiResponse<T> {
  status?: string;
  message?: string;
  data: T;
}

export const checkEligibility = async (): Promise<EligibilityResult> => {
  const response = await api.get<ApiResponse<EligibilityResult>>("/eligibility");
  return response.data.data;
};

export const submitHealthScreening = async (data: {
  hasFever: boolean;
  takingMedication: boolean;
  recentTattoo: boolean;
  tattooDate?: string;
  recentSurgery: boolean;
  surgeryDate?: string;
  pregnant: boolean;
  weight: number;
  travelHistory: boolean;
}) => {
  const response = await api.post<ApiResponse<EligibilityResult>>(
    "/eligibility/screening",
    data,
  );
  return response.data.data;
};
