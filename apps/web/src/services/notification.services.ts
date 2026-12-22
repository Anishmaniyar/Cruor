import api from "@/lib/axios";

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  priority: string;
  status: string;
  isRead: boolean;
  createdAt: string;
}

interface ApiResponse<T> {
  status?: string;
  message?: string;
  data: T;
}

export const getNotifications = async (): Promise<NotificationItem[]> => {
  const response = await api.get<ApiResponse<NotificationItem[]>>("/notification");
  return response.data.data ?? [];
};

export const markNotificationRead = async (id: string) => {
  const response = await api.patch(`/notification/${id}/read`);
  return response.data;
};

export const markAllNotificationsRead = async () => {
  const response = await api.patch("/notification/read-all");
  return response.data;
};

export const deleteNotification = async (id: string) => {
  const response = await api.delete(`/notification/${id}`);
  return response.data;
};
