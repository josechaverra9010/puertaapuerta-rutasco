import { FileDown, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { isActiveBooking } from "@/modules/statuses";
import type { Booking, Trip } from "@/lib/trips-store";
import { passengerWhatsAppMessage, printTripTicket, whatsappShareHref } from "./passenger-notice";

type Props = {
  booking: Booking;
  trip: Trip;
};

/** Acciones del pasajero en Mis reservas (no usa el flujo del conductor). */
export function PassengerSelfTripActions({ booking, trip }: Props) {
  const active = isActiveBooking(booking.status);
  const ticketText = passengerWhatsAppMessage(booking, trip);
  const ticketWa = whatsappShareHref(ticketText);

  const pdf = () => {
    try {
      printTripTicket(booking, trip);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo abrir el PDF");
    }
  };

  return (
    <div className="flex flex-wrap justify-end gap-2">
      {active ? (
        <Button asChild variant="outline" size="sm">
          <a href={ticketWa} target="_blank" rel="noreferrer">
            <MessageCircle className="h-4 w-4" />
            Ticket en WhatsApp
          </a>
        </Button>
      ) : null}
      <Button variant="outline" size="sm" onClick={pdf}>
        <FileDown className="h-4 w-4" />
        PDF
      </Button>
    </div>
  );
}
