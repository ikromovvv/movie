import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-6 text-center">
      <h1 className="text-4xl font-semibold">404</h1>
      <p className="mt-2 text-text-secondary">Sahifa topilmadi.</p>
      <Link to="/" className="btn-primary mt-6">Bosh sahifaga qaytish</Link>
    </div>
  );
}
