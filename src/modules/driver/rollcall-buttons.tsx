import { Button } from "@/components/ui/button";
import type { Booking } from "@/lib/trips-store";
import { rollcallState, type RollcallState } from "@/modules/statuses";

export function RollcallButtons({
  booking,
  onChange,
  disabled,
}: {
  booking: Booking;
  onChange: (state: RollcallState) => void;
  disabled?: boolean;
}) {
  const state = rollcallState(booking);

  if (state === "no_show") {
    return (
      <Button size="sm" variant="outline" disabled={disabled} onClick={() => onChange("pendiente")}>
        Reactivar
      </Button>
    );
  }

  if (state === "a_bordo") {
    return (
      <div className="flex flex-wrap gap-1">
        <Button size="sm" variant="ghost" disabled={disabled} onClick={() => onChange("pendiente")}>
          Pendiente
        </Button>
        <Button size="sm" variant="ghost" disabled={disabled} onClick={() => onChange("no_show")}>
          No se presentó
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-1">
      <Button size="sm" disabled={disabled} onClick={() => onChange("a_bordo")}>
        A bordo
      </Button>
      <Button size="sm" variant="ghost" disabled={disabled} onClick={() => onChange("no_show")}>
        No se presentó
      </Button>
    </div>
  );
}
