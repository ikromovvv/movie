import { create } from "zustand";
import type { AuthResponse, Me } from "@/types/user";

const REFRESH_KEY = "kapilka_refresh_token";

interface AuthState {
  user: Me | null;
  accessToken: string | null;
  refreshToken: string | null;
  isHydrated: boolean;
  setAuth: (data: AuthResponse) => void;
  setAccessToken: (token: string) => void;
  setUser: (user: Me) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  refreshToken: localStorage.getItem(REFRESH_KEY),
  isHydrated: false,
  setAuth: (data) => {
    localStorage.setItem(REFRESH_KEY, data.refresh);
    set({ user: data.user, accessToken: data.access, refreshToken: data.refresh });
  },
  setAccessToken: (token) => set({ accessToken: token }),
  setUser: (user) => set({ user }),
  logout: () => {
    localStorage.removeItem(REFRESH_KEY);
    set({ user: null, accessToken: null, refreshToken: null });
  },
}));
