import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { whatsappHref } from "@/modules/notices/passenger-notice";
import type { OperatorContact } from "./api";

type Props = {
  operator: OperatorContact | null | undefined;
  message: string;
  size?: "default" | "sm";
  variant?: "default" | "outline" | "secondary" | "destructive";
  className?: string;
  label?: string;
};

export function OperatorWhatsAppButton({
  operator,
  message,
  size = "default",
  variant = "outline",
  className,
  label = "WhatsApp a central",
}: Props) {
  const href = operator?.telefono ? whatsappHref(operator.telefono, message) : null;
  if (!href) return null;

  return (
    <Button asChild size={size} variant={variant} className={className}>
      <a href={href} target="_blank" rel="noreferrer">
        <MessageCircle className="h-4 w-4" />
        {label}
      </a>
    </Button>
  );
}
