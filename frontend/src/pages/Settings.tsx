import LinkedCards from "../components/payment/LinkedCards";
import { useAuthStore } from "../store/authStore";

export default function Settings() {
  const user = useAuthStore((s) => s.user);

  if (!user) {
    return <div className="mx-auto max-w-md px-6 py-16 text-center text-text-muted">Tizimga kiring.</div>;
  }

  return (
    <div className="mx-auto max-w-md px-6 py-8">
      <h1 className="mb-6 text-2xl font-semibold">Sozlamalar</h1>

      <div className="card mb-8 flex flex-col gap-4 p-5">
        <div>
          <div className="text-xs text-text-secondary">Username</div>
          <div className="mt-0.5">{user.username}</div>
        </div>
        <div>
          <div className="text-xs text-text-secondary">Ism</div>
          <div className="mt-0.5">{user.first_name} {user.last_name}</div>
        </div>
        <div>
          <div className="text-xs text-text-secondary">Email</div>
          <div className="mt-0.5">{user.email}</div>
        </div>
      </div>

      <h2 className="mb-3 font-medium">Ulangan kartalar</h2>
      <p className="mb-4 text-xs text-text-secondary">
        Pul qo'shish va yechib olish shu kartalar orqali amalga oshiriladi. Faqat oxirgi 4 raqam saqlanadi — to'liq
        karta raqami yoki CVV hech qachon saqlanmaydi.
      </p>
      <LinkedCards />
    </div>
  );
}
