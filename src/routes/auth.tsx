import { createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Car, Loader2, Mail, Lock, User as UserIcon } from "lucide-react";
import { z } from "zod";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import { api } from "@/lib/api";
import { applyLogin, useAuth } from "@/lib/use-auth";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Iniciar sesión · RutasCo" },
      { name: "description", content: "Accede a tu cuenta de RutasCo." },
    ],
  }),
  component: AuthPage,
});

const emailSchema = z.string().trim().email("Email inválido").max(255);
const passSchema = z.string().min(6, "Mínimo 6 caracteres").max(72);
const nameSchema = z.string().trim().min(2, "Nombre muy corto").max(80);

function AuthPage() {
  const { isAuthenticated, homeTo } = useAuth();
  const navigate = useNavigate();
  const router = useRouter();

  useEffect(() => {
    if (isAuthenticated) navigate({ to: homeTo });
  }, [isAuthenticated, homeTo, navigate]);

  return (
    <div className="min-h-screen bg-[image:var(--gradient-soft)]">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-[image:var(--gradient-hero)] text-primary-foreground shadow-[var(--shadow-soft)]">
            <Car className="h-5 w-5" />
          </span>
          <span className="text-sm font-semibold">RutasCo</span>
        </Link>
        <Link to="/" className="text-sm text-muted-foreground hover:text-foreground">Volver</Link>
      </header>

      <main className="mx-auto grid max-w-md gap-6 px-4 py-6 sm:px-6">
        <div className="text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Bienvenido a RutasCo</h1>
          <p className="mt-1 text-sm text-muted-foreground">Inicia sesión o crea tu cuenta para reservar viajes.</p>
        </div>

        <Card>
          <CardContent className="p-5">
            <Tabs defaultValue="login">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="login">Iniciar sesión</TabsTrigger>
                <TabsTrigger value="signup">Crear cuenta</TabsTrigger>
              </TabsList>
              <TabsContent value="login" className="mt-4">
                <LoginForm onDone={() => router.invalidate()} />
              </TabsContent>
              <TabsContent value="signup" className="mt-4">
                <SignupForm onDone={() => router.invalidate()} />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
        <p className="text-center text-xs text-muted-foreground">
          Al continuar aceptas las políticas demo de RutasCo.
        </p>
      </main>
      <Toaster richColors position="top-right" />
    </div>
  );
}

function LoginForm({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const e1 = emailSchema.safeParse(email);
    const e2 = passSchema.safeParse(password);
    if (!e1.success) return toast.error(e1.error.issues[0].message);
    if (!e2.success) return toast.error(e2.error.issues[0].message);
    setLoading(true);
    try {
      const data = await api<{
        access_token: string;
        user: { id: string; email: string };
        profile: { id: string; nombre: string | null; telefono: string | null; documento: string | null; avatar_url: string | null };
        roles: ("admin" | "pasajero")[];
      }>("/auth/login", { method: "POST", json: { email: e1.data, password } });
      applyLogin(data);
      toast.success("Sesión iniciada");
      onDone();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo iniciar sesión");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-3">
      <div className="space-y-1.5">
        <Label htmlFor="login-email">Email</Label>
        <div className="relative">
          <Mail className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input id="login-email" type="email" className="pl-9" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="login-pass">Contraseña</Label>
        <div className="relative">
          <Lock className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input id="login-pass" type="password" className="pl-9" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </div>
      </div>
      <Button type="submit" disabled={loading} className="mt-1">
        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
        Iniciar sesión
      </Button>
    </form>
  );
}

function SignupForm({ onDone }: { onDone: () => void }) {
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = nameSchema.safeParse(nombre);
    const em = emailSchema.safeParse(email);
    const p = passSchema.safeParse(password);
    if (!n.success) return toast.error(n.error.issues[0].message);
    if (!em.success) return toast.error(em.error.issues[0].message);
    if (!p.success) return toast.error(p.error.issues[0].message);
    setLoading(true);
    try {
      const data = await api<{
        access_token: string;
        user: { id: string; email: string };
        profile: { id: string; nombre: string | null; telefono: string | null; documento: string | null; avatar_url: string | null };
        roles: ("admin" | "pasajero")[];
      }>("/auth/register", { method: "POST", json: { nombre: n.data, email: em.data, password } });
      applyLogin(data);
      toast.success("Cuenta creada");
      onDone();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo crear la cuenta");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-3">
      <div className="space-y-1.5">
        <Label htmlFor="su-nombre">Nombre completo</Label>
        <div className="relative">
          <UserIcon className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input id="su-nombre" className="pl-9" value={nombre} onChange={(e) => setNombre(e.target.value)} required />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="su-email">Email</Label>
        <div className="relative">
          <Mail className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input id="su-email" type="email" className="pl-9" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="su-pass">Contraseña</Label>
        <div className="relative">
          <Lock className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input id="su-pass" type="password" className="pl-9" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
        </div>
        <p className="text-[11px] text-muted-foreground">Mínimo 6 caracteres.</p>
      </div>
      <Button type="submit" disabled={loading} className="mt-1">
        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
        Crear cuenta
      </Button>
    </form>
  );
}

