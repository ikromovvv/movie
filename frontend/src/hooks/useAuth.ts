import { useCallback, useEffect, useState } from "react";
import { useAuthStore } from "@/store/authStore";
import * as authService from "@/services/auth";

export function useAuth() {
  const { user, accessToken, refreshToken, setAuth, setUser, setAccessToken, logout } =
    useAuthStore();
  const [isBootstrapping, setIsBootstrapping] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      if (accessToken) {
        setIsBootstrapping(false);
        return;
      }
      if (!refreshToken) {
        setIsBootstrapping(false);
        return;
      }
      try {
        const { access } = await authService.refreshAccess(refreshToken);
        if (cancelled) return;
        setAccessToken(access);
        const me = await authService.fetchMe();
        if (cancelled) return;
        setUser(me);
      } catch {
        if (!cancelled) logout();
      } finally {
        if (!cancelled) setIsBootstrapping(false);
      }
    }

    bootstrap();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const doLogin = useCallback(
    async (username: string, password: string) => {
      const data = await authService.login(username, password);
      setAuth(data);
      return data.user;
    },
    [setAuth]
  );

  const doRegister = useCallback(
    async (payload: { username: string; email?: string; password: string; confirm_password: string }) => {
      const data = await authService.register(payload);
      setAuth(data);
      return data.user;
    },
    [setAuth]
  );

  const doAnonymousLogin = useCallback(async () => {
    const data = await authService.loginAnonymously();
    setAuth(data);
    return data.user;
  }, [setAuth]);

  const doLogout = useCallback(async () => {
    try {
      await authService.logout(refreshToken);
    } catch {
      // ignore network errors on logout
    }
    logout();
  }, [refreshToken, logout]);

  return {
    user,
    isAuthenticated: !!user && !!accessToken,
    isBootstrapping,
    login: doLogin,
    register: doRegister,
    loginAnonymously: doAnonymousLogin,
    logout: doLogout,
  };
}
