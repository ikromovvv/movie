import { api } from "./api";
import type { User } from "../types";

export interface AuthResponse {
  user: User;
  access: string;
  refresh: string;
}

export async function registerUser(payload: {
  username: string;
  email: string;
  name: string;
  password: string;
  confirm_password: string;
}): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>("/auth/register/", payload);
  return data;
}

export async function loginUser(payload: { username: string; password: string }): Promise<AuthResponse> {
  const { data } = await api.post("/auth/login/", payload);
  return { user: data.user, access: data.access, refresh: data.refresh };
}

export async function fetchMe(): Promise<User> {
  const { data } = await api.get<User>("/auth/me/");
  return data;
}
