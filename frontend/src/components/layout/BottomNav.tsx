import { Link, useLocation } from "react-router-dom";
import { Home, Compass, MessageSquare, User } from "lucide-react";

const items = [
  { path: "/", label: "Home", icon: Home },
  { path: "/discover", label: "Discover", icon: Compass },
  { path: "/messages", label: "Chats", icon: MessageSquare },
  { path: "/profile", label: "Profile", icon: User },
];

export function BottomNav() {
  const location = useLocation();

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-surface/95 backdrop-blur border-t border-border pb-[env(safe-area-inset-bottom)]">
      <div className="flex items-center justify-around py-2">
        {items.map(({ path, label, icon: Icon }) => {
          const active =
            path === "/" ? location.pathname === "/" : location.pathname.startsWith(path);
          return (
            <Link
              key={path}
              to={path}
              className={`flex flex-col items-center gap-1 px-4 py-1.5 text-[11px] transition-colors ${
                active ? "text-accent" : "text-muted"
              }`}
            >
              <Icon size={20} />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
