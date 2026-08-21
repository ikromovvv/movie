import { Link } from "react-router-dom";
import { Button } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 text-center px-4 bg-bg">
      <p className="text-6xl font-semibold text-accent">404</p>
      <p className="text-primary font-medium">This page doesn&rsquo;t exist.</p>
      <Link to="/">
        <Button variant="secondary">Back home</Button>
      </Link>
    </div>
  );
}
