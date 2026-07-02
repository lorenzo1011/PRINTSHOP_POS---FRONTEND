import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LockKeyhole, Printer, User } from "lucide-react";
import { useForm } from "react-hook-form";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { Field, Input } from "../../components/ui/form";
import { apiMessage } from "../../lib/api";
import { authApi } from "../../lib/resources";
import { useAuthStore } from "../../store/auth-store";

const schema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

type LoginForm = z.infer<typeof schema>;

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const token = useAuthStore((state) => state.accessToken);
  const clearSession = useAuthStore((state) => state.clearSession);
  const setSession = useAuthStore((state) => state.setSession);
  const form = useForm<LoginForm>({ resolver: zodResolver(schema), defaultValues: { username: "", password: "" } });
  const login = useMutation({
    mutationFn: authApi.login,
    onSuccess: (session) => {
      clearSession();
      queryClient.clear();
      setSession(session);
      queryClient.setQueryData(["me", session.access], session.user);
      toast.success(`Welcome back, ${session.user.first_name || session.user.username}`);
      navigate((location.state as { from?: string } | null)?.from ?? (session.user.role === "cashier" ? "/pos" : "/dashboard"), { replace: true });
    },
    onError: (error) => toast.error(apiMessage(error, "Login failed")),
  });

  if (token) return <Navigate to="/pos" replace />;

  return (
    <div className="grid min-h-screen bg-slate-950 p-4 lg:grid-cols-[1.1fr_0.9fr]">
      <section className="relative hidden overflow-hidden rounded-lg bg-[url('/src/assets/hero.png')] bg-cover bg-center lg:block">
        <div className="absolute inset-0 bg-slate-950/55" />
        <div className="absolute bottom-10 left-10 max-w-xl text-white">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm backdrop-blur">
            <Printer className="h-4 w-4" />
            Local LAN Printing Shop POS
          </div>
          <h1 className="text-5xl font-bold tracking-normal">Printing Shop POS</h1>
          <p className="mt-4 text-lg text-slate-200">Fast cashier checkout, role-aware management, inventory, reporting, receipts, and approvals in one polished console.</p>
        </div>
      </section>
      <section className="grid place-items-center p-2 sm:p-8">
        <Card className="w-full max-w-md p-6 sm:p-8">
          <div className="mb-8">
            <div className="mb-5 grid h-12 w-12 place-items-center rounded-md bg-slate-950 text-white">
              <Printer className="h-6 w-6" />
            </div>
            <h2 className="text-2xl font-bold text-slate-950">Sign in</h2>
            <p className="mt-1 text-sm text-slate-500">Use your cashier, manager, or admin account.</p>
          </div>
          <form className="space-y-4" onSubmit={form.handleSubmit((values) => login.mutate(values))}>
            <Field label="Username">
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input className="pl-9" autoComplete="username" {...form.register("username")} />
              </div>
              {form.formState.errors.username ? <p className="text-xs text-rose-600">{form.formState.errors.username.message}</p> : null}
            </Field>
            <Field label="Password">
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input className="pl-9" type="password" autoComplete="current-password" {...form.register("password")} />
              </div>
              {form.formState.errors.password ? <p className="text-xs text-rose-600">{form.formState.errors.password.message}</p> : null}
            </Field>
            <Button className="w-full" size="lg" disabled={login.isPending}>
              {login.isPending ? "Signing in..." : "Sign in"}
            </Button>
          </form>
        </Card>
      </section>
    </div>
  );
}
