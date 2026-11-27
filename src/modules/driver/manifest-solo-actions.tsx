import { Link } from "@tanstack/react-router";
import { Copy, ExternalLink, Maximize2, QrCode } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ManifestQr } from "@/modules/manifest/manifest-qr";
import { conductorSalidaHoyPath, manifestPantallaUrl } from "@/modules/manifest/manifest-solo-url";

type Props = {
  tripId: string;
  size?: "default" | "sm";
};

export function ManifestSoloActions({ tripId, size = "default" }: Props) {
  const [open, setOpen] = useState(false);
  const url = useMemo(() => manifestPantallaUrl(tripId), [tripId, open]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Enlace copiado");
    } catch {
      toast.error("No se pudo copiar");
    }
  };

  const sm = size === "sm";

  return (
    <div className="flex flex-wrap gap-2">
      <Button asChild variant="outline" size={sm ? "sm" : "default"}>
        <Link to="/manifiesto/$tripId/pantalla" params={{ tripId }} target="_blank" rel="noreferrer">
          <Maximize2 className="h-4 w-4" /> Pantalla manifiesto
        </Link>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" size={sm ? "sm" : "default"}>
            <QrCode className="h-4 w-4" /> QR en el bus
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>QR del manifiesto</DialogTitle>
            <DialogDescription>
              Escanea desde el celular o tablet. Abre la lista en pantalla grande sin pasar por el panel.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center gap-3">
            <ManifestQr url={url} size={200} />
            <p className="break-all text-center text-xs text-muted-foreground">{url}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="outline" size="sm" onClick={() => void copy()}>
                <Copy className="h-4 w-4" /> Copiar enlace
              </Button>
              <Button asChild size="sm">
                <a href={url} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-4 w-4" /> Abrir
                </a>
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function ConductorSalidaHoyLink({ size = "sm" }: { size?: "default" | "sm" }) {
  return (
    <Button asChild variant="secondary" size={size === "sm" ? "sm" : "default"}>
      <Link to={conductorSalidaHoyPath()} target="_blank" rel="noreferrer">
        <Maximize2 className="h-4 w-4" /> Salida de hoy
      </Link>
    </Button>
  );
}
