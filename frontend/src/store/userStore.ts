import { create } from "zustand";
import type { PublicUser } from "@/types/user";

interface UserState {
  onlineUsers: PublicUser[];
  onlineCount: number;
  setOnlineUsers: (users: PublicUser[]) => void;
  setOnlineCount: (count: number) => void;
  markUserStatus: (userId: number, isOnline: boolean) => void;
}

export const useUserStore = create<UserState>((set) => ({
  onlineUsers: [],
  onlineCount: 0,
  setOnlineUsers: (users) => set({ onlineUsers: users, onlineCount: users.length }),
  setOnlineCount: (count) => set({ onlineCount: count }),
  markUserStatus: (userId, isOnline) =>
    set((state) => ({
      onlineUsers: isOnline
        ? state.onlineUsers
        : state.onlineUsers.filter((u) => u.id !== userId),
    })),
}));
