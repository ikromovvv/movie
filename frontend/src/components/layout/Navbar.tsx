import { Link, useLocation, useNavigate } from "react-router-dom";
import { Circle, MessageSquare, Compass, LogOut } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { useAuth } from "@/hooks/useAuth";

export function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const isActive = (path: string) => location.pathname.startsWith(path);

  return (
    <header className="hidden md:flex items-center justify-between px-8 py-4 border-b border-border bg-bg/80 backdrop-blur sticky top-0 z-30">
      <Link to="/" className="flex items-center gap-2">
        <span className="w-2.5 h-2.5 rounded-full bg-accent" />
        <span className="font-semibold text-primary tracking-tight">Online Kapilka</span>
      </Link>

      <nav className="flex items-center gap-1">
        <Link
          to="/discover"
          className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-sm transition-colors ${
            isActive("/discover") ? "text-primary bg-surface" : "text-secondary hover:text-primary"
          }`}
        >
          <Compass size={16} />
          Discover
        </Link>
        <Link
          to="/messages"
          className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-sm transition-colors ${
            isActive("/messages") ? "text-primary bg-surface" : "text-secondary hover:text-primary"
          }`}
        >
          <MessageSquare size={16} />
          Messages
        </Link>
      </nav>

      <div className="flex items-center gap-4">
        <span className="flex items-center gap-1.5 text-xs text-secondary">
          <Circle size={8} className="fill-accent text-accent" />
          Online
        </span>
        <button
          onClick={() => navigate("/profile")}
          className="flex items-center gap-2 hover:opacity-80 transition-opacity"
        >
          <Avatar name={user?.display_name || user?.username || "?"} src={user?.avatar} size="sm" />
        </button>
        <button
          onClick={() => logout()}
          className="text-muted hover:text-red-400 transition-colors"
          aria-label="Log out"
        >
          <LogOut size={17} />
        </button>
      </div>
    </header>
  );
}
