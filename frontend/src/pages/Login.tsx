import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";

import { loginUser } from "../services/auth";
import { useAuthStore } from "../store/authStore";

const schema = z.object({
  username: z.string().min(1, "Required"),
  password: z.string().min(1, "Required"),
});
type FormData = z.infer<typeof schema>;

export default function Login() {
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
      const res = await loginUser(data);
      setAuth(res);
      navigate("/dashboard");
    } catch {
      setError("root", { message: "Login yoki parol noto'g'ri." });
    }
  };

  return (
    <div className="mx-auto flex min-h-[80vh] max-w-sm flex-col justify-center px-6">
      <h1 className="mb-1 text-2xl font-semibold">Kirish</h1>
      <p className="mb-6 text-sm text-text-secondary">Online Kapilka hisobingizga kiring.</p>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-3">
        <input className="input" placeholder="Username" {...register("username")} />
        {errors.username && <p className="text-xs text-danger">{errors.username.message}</p>}
        <input className="input" type="password" placeholder="Parol" {...register("password")} />
        {errors.password && <p className="text-xs text-danger">{errors.password.message}</p>}
        {errors.root && <p className="text-xs text-danger">{errors.root.message}</p>}
        <button className="btn-primary mt-2" disabled={isSubmitting} type="submit">
          {isSubmitting ? "Kirilmoqda..." : "Kirish"}
        </button>
      </form>
      <p className="mt-4 text-sm text-text-secondary">
        Hisobingiz yo'qmi? <Link to="/register" className="text-primary">Ro'yxatdan o'tish</Link>
      </p>
    </div>
  );
}
