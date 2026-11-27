import { FileDown, MessageCircle, Phone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { isActiveBooking } from "@/modules/statuses";
import { passengerWhatsAppMessage, printTripTicket, telHref, whatsappHref } from "./passenger-notice";
import type { Booking, Trip } from "@/lib/trips-store";

type Props = {
  booking: Booking;
  trip: Trip;
  compact?: boolean;
};

export function PassengerNoticeButtons({ booking, trip, compact }: Props) {
  const text = passengerWhatsAppMessage(booking, trip);
  const wa = whatsappHref(booking.telefono, text);
  const call = telHref(booking.telefono);
  const canMessage = Boolean(wa) && isActiveBooking(booking.status);
  const canCall = Boolean(call);

  const pdf = () => {
    try {
      printTripTicket(booking, trip);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo abrir el PDF");
    }
  };

  if (compact) {
    return (
      <div className="flex justify-end gap-1 print:hidden">
        <Button asChild variant="ghost" size="icon" className="h-8 w-8" disabled={!canCall}>
          <a
            href={canCall && call ? call : undefined}
            aria-label={`Llamar a ${booking.pasajero}`}
            title="Llamar"
            onClick={(e) => {
              if (!canCall) e.preventDefault();
            }}
          >
            <Phone className="h-4 w-4" />
          </a>
        </Button>
        <Button asChild variant="ghost" size="icon" className="h-8 w-8" disabled={!canMessage}>
          <a
            href={canMessage && wa ? wa : undefined}
            target="_blank"
            rel="noreferrer"
            aria-label={`WhatsApp a ${booking.pasajero}`}
            title="WhatsApp"
            onClick={(e) => {
              if (!canMessage) e.preventDefault();
            }}
          >
            <MessageCircle className="h-4 w-4" />
          </a>
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="PDF del ticket" title="PDF" onClick={pdf}>
          <FileDown className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      <Button asChild variant="outline" size="sm" disabled={!canCall}>
        <a
          href={canCall && call ? call : undefined}
          onClick={(e) => {
            if (!canCall) e.preventDefault();
          }}
        >
          <Phone className="h-4 w-4" />
          Llamar
        </a>
      </Button>
      <Button asChild variant="outline" size="sm" disabled={!canMessage}>
        <a
          href={canMessage && wa ? wa : undefined}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => {
            if (!canMessage) e.preventDefault();
          }}
        >
          <MessageCircle className="h-4 w-4" />
          WhatsApp
        </a>
      </Button>
      <Button variant="outline" size="sm" onClick={pdf}>
        <FileDown className="h-4 w-4" />
        PDF
      </Button>
    </div>
  );
}
