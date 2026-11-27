import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Booking } from "@/lib/trips-store";
import { isActiveBooking } from "@/modules/statuses";
import { manifestPaymentLabel } from "./payment-summary";

type Props = {
  booking: Booking;
  managePayment?: boolean;
  disabled?: boolean;
  onMarkPaid?: () => void;
  onMarkPending?: () => void;
};

export function ManifestPaymentCell({ booking, managePayment, disabled, onMarkPaid, onMarkPending }: Props) {
  if (!isActiveBooking(booking.status)) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }

  const paid = booking.status === "pagada";

  return (
    <div className="flex flex-col items-start gap-1 print:block">
      <span
        className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium md:text-sm ${
          paid ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"
        }`}
      >
        {manifestPaymentLabel(booking.status)}
      </span>
      {managePayment ? (
        <div className="flex flex-wrap gap-1 print:hidden">
          {paid ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              disabled={disabled}
              onClick={onMarkPending}
            >
              {disabled ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
              Cobrar en punto
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-7 px-2 text-xs"
              disabled={disabled}
              onClick={onMarkPaid}
            >
              {disabled ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
              Marcar pagada
            </Button>
          )}
        </div>
      ) : null}
    </div>
  );
}
