import { useEffect } from "react";

import Toaster from "./components/ui/Toaster";
import MobileNav from "./components/layout/MobileNav";
import Navbar from "./components/layout/Navbar";
import AppRouter from "./router";
import { useAuthStore } from "./store/authStore";

export default function App() {
  const hydrate = useAuthStore((s) => s.hydrate);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  return (
    <div className="min-h-screen bg-bg pb-16 sm:pb-0">
      <Navbar />
      <AppRouter />
      <MobileNav />
      <Toaster />
    </div>
  );
}
