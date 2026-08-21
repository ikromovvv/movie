import { api } from "./api";
import type { AuthResponse, Me } from "@/types/user";

export async function register(payload: {
  username: string;
  email?: string;
  password: string;
  confirm_password: string;
}): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>("/auth/register/", payload);
  return data;
}

export async function login(username: string, password: string): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>("/auth/login/", { username, password });
  return data;
}

export async function loginAnonymously(): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>("/auth/anonymous/");
  return data;
}

export async function refreshAccess(refresh: string): Promise<{ access: string }> {
  const { data } = await api.post<{ access: string }>("/auth/refresh/", { refresh });
  return data;
}

export async function logout(refresh: string | null): Promise<void> {
  await api.post("/auth/logout/", refresh ? { refresh } : {});
}

export async function fetchMe(): Promise<Me> {
  const { data } = await api.get<Me>("/users/me/");
  return data;
}

export async function updateMe(payload: Partial<Me>): Promise<Me> {
  const { data } = await api.patch<Me>("/users/me/", payload);
  return data;
}
