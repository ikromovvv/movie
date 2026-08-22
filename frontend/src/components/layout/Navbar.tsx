import { Landmark } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { useAuthStore } from "../../store/authStore";

export default function Navbar() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-40 hidden border-b border-border bg-bg/80 backdrop-blur sm:block">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link to="/" className="flex items-center gap-2 font-semibold text-text-primary">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-bg">
            <Landmark size={18} />
          </span>
          Online Kapilka
        </Link>
        <nav className="flex items-center gap-6 text-sm text-text-secondary">
          {user && <Link to="/dashboard" className="hover:text-text-primary">Dashboard</Link>}
          {user && <Link to="/settings" className="hover:text-text-primary">Sozlamalar</Link>}
          {user ? (
            <>
              <Link to="/create-goal" className="btn-primary">Maqsad yaratish</Link>
              <button onClick={() => { logout(); navigate("/"); }} className="hover:text-text-primary">
                Chiqish
              </button>
            </>
          ) : (
            <Link to="/login" className="hover:text-text-primary">Kirish</Link>
          )}
        </nav>
      </div>
    </header>
  );
}
