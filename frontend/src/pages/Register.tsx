import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";

import { registerUser } from "../services/auth";
import { useAuthStore } from "../store/authStore";

const schema = z
  .object({
    name: z.string().min(1, "Ismingizni kiriting"),
    username: z.string().min(3, "Kamida 3 belgi"),
    email: z.string().email("Email noto'g'ri"),
    password: z.string().min(8, "Kamida 8 belgi"),
    confirm_password: z.string().min(8, "Kamida 8 belgi"),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "Parollar mos emas",
    path: ["confirm_password"],
  });
type FormData = z.infer<typeof schema>;

export default function Register() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async (data: FormData) => {
    try {
      const res = await registerUser(data);
      setAuth(res);
      navigate("/dashboard");
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: Record<string, string[]> } })?.response?.data
          ? Object.values((err as { response: { data: Record<string, string[]> } }).response.data).flat().join(" ")
          : "Ro'yxatdan o'tishda xatolik.";
      setError("root", { message });
    }
  };

  return (
    <div className="mx-auto flex min-h-[80vh] max-w-sm flex-col justify-center px-6 py-10">
      <h1 className="mb-1 text-2xl font-semibold">Ro'yxatdan o'tish</h1>
      <p className="mb-6 text-sm text-text-secondary">Bir necha soniyada hisob yarating.</p>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-3">
        <input className="input" placeholder="Ism familiya" {...register("name")} />
        {errors.name && <p className="text-xs text-danger">{errors.name.message}</p>}
        <input className="input" placeholder="Username" {...register("username")} />
        {errors.username && <p className="text-xs text-danger">{errors.username.message}</p>}
        <input className="input" placeholder="Email" {...register("email")} />
        {errors.email && <p className="text-xs text-danger">{errors.email.message}</p>}
        <input className="input" type="password" placeholder="Parol" {...register("password")} />
        {errors.password && <p className="text-xs text-danger">{errors.password.message}</p>}
        <input className="input" type="password" placeholder="Parolni tasdiqlang" {...register("confirm_password")} />
        {errors.confirm_password && <p className="text-xs text-danger">{errors.confirm_password.message}</p>}
        {errors.root && <p className="text-xs text-danger">{errors.root.message}</p>}
        <button className="btn-primary mt-2" disabled={isSubmitting} type="submit">
          {isSubmitting ? "Yaratilmoqda..." : "Ro'yxatdan o'tish"}
        </button>
      </form>
      <p className="mt-4 text-sm text-text-secondary">
        Hisobingiz bormi? <Link to="/login" className="text-primary">Kirish</Link>
      </p>
    </div>
  );
}
