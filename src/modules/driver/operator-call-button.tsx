import { Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { telHref } from "@/modules/notices/passenger-notice";
import type { OperatorContact } from "./api";

type Props = {
  operator: OperatorContact | null | undefined;
  size?: "default" | "sm";
  variant?: "default" | "outline" | "secondary" | "destructive";
  className?: string;
  label?: string;
};

export function OperatorCallButton({
  operator,
  size = "default",
  variant = "outline",
  className,
  label = "Llamar al operador",
}: Props) {
  const tel = operator?.telefono ? telHref(operator.telefono) : null;
  if (!tel) return null;

  const who = operator?.nombre?.trim() || "operador";

  return (
    <Button asChild size={size} variant={variant} className={className}>
      <a href={tel} aria-label={`${label}: ${who}`} title={operator?.display ?? operator?.telefono}>
        <Phone className="h-4 w-4" />
        {label}
        {operator?.display ? <span className="text-xs opacity-80">· {operator.display}</span> : null}
      </a>
    </Button>
  );
}
