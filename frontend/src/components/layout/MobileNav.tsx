import { Compass, Home, Plus, User, LayoutGrid } from "lucide-react";
import { NavLink } from "react-router-dom";

import { useAuthStore } from "../../store/authStore";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `flex flex-1 flex-col items-center gap-1 py-2 text-[11px] ${
    isActive ? "text-primary" : "text-text-muted"
  }`;

export default function MobileNav() {
  const user = useAuthStore((s) => s.user);

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 flex items-center border-t border-border bg-surface/95 backdrop-blur sm:hidden">
      <NavLink to="/" end className={linkClass}>
        <Home size={20} />
        Home
      </NavLink>
      <NavLink to="/explore" className={linkClass}>
        <Compass size={20} />
        Explore
      </NavLink>
      <NavLink to="/create-campaign" className="flex flex-1 flex-col items-center py-1.5">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-bg shadow-lg shadow-primary/30">
          <Plus size={22} />
        </span>
      </NavLink>
      <NavLink to="/dashboard" className={linkClass}>
        <LayoutGrid size={20} />
        Dashboard
      </NavLink>
      <NavLink to={user ? "/settings" : "/login"} className={linkClass}>
        <User size={20} />
        Profile
      </NavLink>
    </nav>
  );
}
