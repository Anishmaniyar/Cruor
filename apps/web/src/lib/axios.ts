import axios from "axios";

const TOKEN_KEY = "cruor-access-token";
const AUTH_STATE_KEY = "cruor-auth";

// The API origin comes from the environment so the same build works locally and
// in production. NEXT_PUBLIC_* values are inlined at BUILD time, so this must be
// set in the Vercel project's Environment Variables and the project must be
// redeployed before a change takes effect.
const API_URL = process.env.NEXT_PUBLIC_API_URL;

if (!API_URL) {
  // Failing loudly here is deliberate. Without this warning the baseURL silently
  // becomes the literal string "undefined/api/v1", every request 404s against the
  // frontend's own domain, and NOTHING shows up in the backend logs because the
  // request never reaches the API.
}

const api = axios.create({
  baseURL: `${API_URL}/api/v1`,
  withCredentials: true,
});

// Attach the stored access token to every request.
// The backend reads the token from the `Authorization: Bearer` header.
api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Shared refresh promise so concurrent 401s share one refresh operation.
let refreshPromise: Promise<void> | null = null;

function clearAuthState() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(AUTH_STATE_KEY);
}

function redirectToLogin() {
  if (typeof window === "undefined") return;
  window.location.href = window.location.pathname.startsWith("/hospital")
    ? "/hospital/login"
    : "/login";
}

function refreshAccessToken(): Promise<void> {
  if (!refreshPromise) {
    refreshPromise = api
      .post("/auth/refresh")
      .then((response) => {
        // Backend returns the new access token in the refresh response body.
        const newToken =
          response.data?.data?.accessToken ?? response.data?.accessToken;

        if (newToken) {
          window.localStorage.setItem(TOKEN_KEY, newToken);
        }
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

api.interceptors.response.use(
  (response) => response,

  async (error) => {
    const originalRequest = error.config as typeof error.config & {
      _retry?: boolean;
    };

    if (!originalRequest) {
      return Promise.reject(error);
    }

    const isRefreshRequest =
      typeof originalRequest.url === "string" &&
      originalRequest.url.includes("/auth/refresh");

    if (
      error.response?.status !== 401 ||
      isRefreshRequest ||
      originalRequest._retry
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      await refreshAccessToken();
      return api(originalRequest);
    } catch (refreshError) {
      clearAuthState();
      redirectToLogin();
      return Promise.reject(refreshError);
    }
  },
);

export default api;
