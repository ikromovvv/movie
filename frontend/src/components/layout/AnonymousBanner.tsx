import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

export function AnonymousBanner() {
  const { user } = useAuth();
  if (!user?.is_anonymous_user) return null;

  return (
    <div className="bg-accent-soft border-b border-accent/20 text-accent text-xs sm:text-sm px-4 py-2 flex items-center justify-center gap-2 text-center">
      <span>You&rsquo;re chatting anonymously. Create an account to keep your conversations.</span>
      <Link to="/register" className="underline font-medium shrink-0">
        Sign up
      </Link>
    </div>
  );
}
