import { Badge } from "@/components/ui/badge";
import {
  BOOKING_STATUS_LABEL,
  bookingBadgeClass,
  ROLLCALL_LABEL,
  rollcallBadgeClass,
  rollcallState,
  TRIP_STATUS_LABEL,
  tripBadgeClass,
  type BookingStatus,
  type RollcallState,
  type TripStatus,
} from "./statuses";

export function TripStatusBadge({ status }: { status?: TripStatus | string | null }) {
  const value = (status ?? "publicado") as TripStatus;
  return <Badge className={tripBadgeClass(value)}>{TRIP_STATUS_LABEL[value] ?? value}</Badge>;
}

export function BookingStatusBadge({ status }: { status?: BookingStatus | string | null }) {
  const value = (status ?? "confirmada") as BookingStatus;
  return <Badge className={bookingBadgeClass(value)}>{BOOKING_STATUS_LABEL[value] ?? value}</Badge>;
}

export function RollcallBadge({ booking }: { booking: { status?: BookingStatus | string | null; aBordo?: boolean } }) {
  const state: RollcallState = rollcallState(booking);
  return <Badge className={rollcallBadgeClass(state)}>{ROLLCALL_LABEL[state]}</Badge>;
}
