import { Outlet } from "react-router-dom";
import { Navbar } from "./Navbar";
import { BottomNav } from "./BottomNav";
import { AnonymousBanner } from "./AnonymousBanner";
import { usePresence } from "@/hooks/usePresence";

export function AppShell() {
  usePresence();

  return (
    <div className="min-h-screen flex flex-col bg-bg">
      <Navbar />
      <AnonymousBanner />
      <main className="flex-1 flex flex-col pb-16 md:pb-0">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}
