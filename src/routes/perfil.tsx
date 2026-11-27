import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Camera, Loader2, LogOut, ShieldCheck, User as UserIcon } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { AuthGate } from "@/components/auth-gate";
import { RedirectIfAdmin } from "@/components/role-gates";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { api, apiBase, assetUrl, getToken } from "@/lib/api";
import { refreshProfile, useAuth, type Profile } from "@/lib/use-auth";

export const Route = createFileRoute("/perfil")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Mi perfil · RutasCo" },
      { name: "description", content: "Administra tu perfil de pasajero en RutasCo." },
    ],
  }),
  component: PerfilPage,
});

function PerfilPage() {
  return (
    <AppShell>
      <RedirectIfAdmin>
        <AuthGate title="Inicia sesión para ver tu perfil" message="Tu perfil guarda tus datos de pasajero para reservas más rápidas.">
          <PerfilContent />
        </AuthGate>
      </RedirectIfAdmin>
    </AppShell>
  );
}

const profileSchema = z.object({
  nombre: z.string().trim().min(2, "Nombre muy corto").max(80),
  telefono: z.string().trim().min(7, "Teléfono inválido").max(20),
  documento: z.string().trim().min(5, "Documento inválido").max(20),
});

function PerfilContent() {
  const { user, isAdmin, signOut } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [documento, setDocumento] = useState("");

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await api<{ profile: Profile }>("/profile");
        if (cancelled) return;
        const p = data.profile ?? { id: user.id, nombre: "", telefono: "", documento: "", avatar_url: null };
        setProfile(p);
        setNombre(p.nombre ?? "");
        setTelefono(p.telefono ?? "");
        setDocumento(p.documento ?? "");
        setAvatarUrl(assetUrl(p.avatar_public_url ?? p.avatar_url));
      } catch {
        if (!cancelled) {
          setProfile({ id: user.id, nombre: "", telefono: "", documento: "", avatar_url: null });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [user]);

  const save = async () => {
    if (!user) return;
    const parsed = profileSchema.safeParse({ nombre, telefono, documento });
    if (!parsed.success) return toast.error(parsed.error.issues[0].message);
    setSaving(true);
    try {
      const data = await api<{ profile: Profile }>("/profile", { method: "PUT", json: parsed.data });
      setProfile(data.profile);
      refreshProfile(data.profile);
      toast.success("Perfil actualizado");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo guardar");
    } finally {
      setSaving(false);
    }
  };

  const onAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user) return;
    if (file.size > 3 * 1024 * 1024) return toast.error("La imagen debe pesar menos de 3 MB");
    if (!file.type.startsWith("image/")) return toast.error("Selecciona una imagen");
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const token = getToken();
      const res = await fetch(`${apiBase()}/profile/avatar`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: form,
      });
      const data = (await res.json().catch(() => ({}))) as { profile?: Profile; error?: string };
      if (!res.ok) throw new Error(data.error || "No se pudo subir la foto");
      if (data.profile) {
        setProfile(data.profile);
        refreshProfile(data.profile);
        setAvatarUrl(assetUrl(data.profile.avatar_public_url ?? data.profile.avatar_url));
      }
      toast.success("Foto actualizada");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo subir la foto");
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto grid max-w-2xl place-items-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const initials = (nombre || user?.email || "U").split(/\s+/).map((s) => s[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Mi perfil</h1>
          <p className="mt-1 text-sm text-muted-foreground">Datos del pasajero · usados al reservar.</p>
        </div>
        <Button variant="outline" size="sm" onClick={signOut}>
          <LogOut className="h-4 w-4" /> Salir
        </Button>
      </div>

      <Card className="mb-6">
        <CardContent className="flex flex-col items-center gap-4 p-6 sm:flex-row sm:items-center">
          <div className="relative">
            <Avatar className="h-20 w-20 ring-2 ring-border">
              <AvatarImage src={avatarUrl ?? undefined} alt={nombre} />
              <AvatarFallback className="text-lg">{initials}</AvatarFallback>
            </Avatar>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="absolute -bottom-1 -right-1 grid h-8 w-8 place-items-center rounded-full border border-border bg-background shadow hover:bg-muted"
              aria-label="Cambiar foto"
              disabled={uploading}
            >
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onAvatarChange} />
          </div>
          <div className="text-center sm:text-left">
            <div className="text-base font-semibold">{nombre || "Sin nombre"}</div>
            <div className="text-sm text-muted-foreground">{user?.email}</div>
            <div className="mt-2 flex flex-wrap justify-center gap-1.5 sm:justify-start">
              <Badge variant="secondary"><UserIcon className="h-3 w-3" /> Pasajero</Badge>
              {isAdmin && (
                <Badge className="bg-primary/10 text-primary hover:bg-primary/15"><ShieldCheck className="h-3 w-3" /> Admin</Badge>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="grid gap-4 p-6">
          <div className="space-y-1.5">
            <Label htmlFor="nombre">Nombre completo</Label>
            <Input id="nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej: María Gómez" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="tel">Teléfono</Label>
              <Input id="tel" inputMode="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="300 123 4567" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="doc">Documento (cédula)</Label>
              <Input id="doc" inputMode="numeric" value={documento} onChange={(e) => setDocumento(e.target.value)} placeholder="1.012.345.678" />
            </div>
          </div>
          <Separator className="my-1" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">Tus datos están protegidos y solo se usan para tus reservas.</p>
            <div className="flex gap-2">
              <Button asChild variant="outline">
                <Link to="/mis-reservas">Mis reservas</Link>
              </Button>
              <Button onClick={save} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Guardar cambios
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
