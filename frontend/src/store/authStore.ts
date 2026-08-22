import { create } from "zustand";

import type { User } from "../types";

interface AuthState {
  user: User | null;
  access: string | null;
  refresh: string | null;
  setAuth: (data: { user?: User | null; access: string; refresh: string }) => void;
  setUser: (user: User) => void;
  logout: () => void;
  hydrate: () => void;
}

const ACCESS_KEY = "kapilka_access";
const REFRESH_KEY = "kapilka_refresh";
const USER_KEY = "kapilka_user";

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  access: null,
  refresh: null,
  setAuth: ({ user, access, refresh }) => {
    localStorage.setItem(ACCESS_KEY, access);
    localStorage.setItem(REFRESH_KEY, refresh);
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    set((state) => ({ access, refresh, user: user ?? state.user }));
  },
  setUser: (user) => {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    set({ user });
  },
  logout: () => {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(USER_KEY);
    set({ user: null, access: null, refresh: null });
  },
  hydrate: () => {
    try {
      const access = localStorage.getItem(ACCESS_KEY);
      const refresh = localStorage.getItem(REFRESH_KEY);
      const userRaw = localStorage.getItem(USER_KEY);
      set({
        access,
        refresh,
        user: userRaw ? (JSON.parse(userRaw) as User) : null,
      });
    } catch {
      // ignore corrupted storage
    }
  },
}));

export function getStoredTokens() {
  return {
    access: localStorage.getItem(ACCESS_KEY),
    refresh: localStorage.getItem(REFRESH_KEY),
  };
}

export function storeTokens(access: string, refresh: string) {
  localStorage.setItem(ACCESS_KEY, access);
  localStorage.setItem(REFRESH_KEY, refresh);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(USER_KEY);
}
