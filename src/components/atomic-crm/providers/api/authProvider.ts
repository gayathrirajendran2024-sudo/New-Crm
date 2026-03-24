import type { AuthProvider } from "ra-core";
import {
  apiFetch,
  clearAuthToken,
  getAuthToken,
  setAuthToken,
} from "./httpClient";

const IDENTITY_KEY = "crm.auth.identity";

type Identity = {
  id: number | string;
  fullName: string;
  email?: string;
  role?: string;
  avatar?: string;
};

const setIdentity = (identity: Identity) => {
  localStorage.setItem(IDENTITY_KEY, JSON.stringify(identity));
};

const getIdentityFromStorage = (): Identity | null => {
  const raw = localStorage.getItem(IDENTITY_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Identity;
  } catch {
    return null;
  }
};

const clearIdentity = () => {
  localStorage.removeItem(IDENTITY_KEY);
};

export const authProvider: AuthProvider = {
  login: async (params: any) => {
    if (params?.ssoDomain) {
      throw new Error("SSO is not configured for the custom backend");
    }

    const response = await apiFetch<{
      token: string;
      user: { id: number; name: string; email: string; role?: string };
    }>("/login", {
      method: "POST",
      body: JSON.stringify({
        email: params.email,
        password: params.password,
      }),
    });

    setAuthToken(response.token);
    setIdentity({
      id: response.user.id,
      fullName: response.user.name,
      email: response.user.email,
      role: response.user.role,
    });
  },

  logout: async () => {
    clearAuthToken();
    clearIdentity();
  },

  checkAuth: async () => {
    const token = getAuthToken();
    if (!token) {
      throw { redirectTo: "/login", message: false };
    }
  },

  checkError: async (error) => {
    const status = error?.status;
    if (status === 401 || status === 403) {
      clearAuthToken();
      clearIdentity();
      throw { redirectTo: "/login", message: false };
    }
  },

  getIdentity: async () => {
    const identity = getIdentityFromStorage();
    if (!identity) {
      const user = await apiFetch<{ id: number; name: string; email: string; role?: string }>(
        "/me",
      );
      const mapped = {
        id: user.id,
        fullName: user.name,
        email: user.email,
        role: user.role,
      };
      setIdentity(mapped);
      return mapped;
    }

    return identity;
  },

  canAccess: async () => true,

  // Compatibility stubs for oauth consent page
  getAuthorizationDetails: async () => ({
    data: null,
    error: { message: "OAuth authorization is not configured" },
  }),
  approveAuthorization: async () => ({
    data: null,
    error: { message: "OAuth authorization is not configured" },
  }),
  denyAuthorization: async () => ({
    data: null,
    error: { message: "OAuth authorization is not configured" },
  }),
};
