<?php

declare(strict_types=1);

/** Alertas del día: cupos bajos, viajes vacíos, datos incompletos. */

function admin_day_alerts(PDO $pdo): array
{
    $tz = new DateTimeZone('America/Bogota');
    $now = new DateTimeImmutable('now', $tz);
    $from = $now->modify('-30 minutes')->format('Y-m-d H:i');
    $until24 = $now->modify('+24 hours')->format('Y-m-d H:i');
    $untilTomorrow = $now->modify('+1 day')->format('Y-m-d') . ' 23:59';
    $until = $until24 >= $untilTomorrow ? $until24 : $untilTomorrow;

    $tripStmt = $pdo->prepare(
        'SELECT ' . trip_row_columns() . ',
                COALESCE(o.ocupados, 0) AS ocupados
         FROM trips t
         LEFT JOIN ' . ocupados_join_sql() . ' o ON o.trip_id = t.id
         WHERE t.status IN (\'publicado\', \'lleno\', \'en_curso\')
           AND CONCAT(t.fecha, \' \', LEFT(t.hora, 5)) BETWEEN ? AND ?
         ORDER BY t.fecha, t.hora'
    );
    $tripStmt->execute([$from, $until]);
    $lowSeats = [];
    $emptyTrips = [];
    $driverIncidents = [];
    foreach ($tripStmt->fetchAll() as $row) {
        $trip = format_trip($row);
        $ocupados = (int) $row['ocupados'];
        $cupos = (int) $row['asientos'];
        $disponibles = max(0, $cupos - $ocupados);
        if (!empty($row['driver_incident_at'])) {
            $incident = format_driver_incident($row);
            if ($incident !== null) {
                $driverIncidents[] = [
                    'trip' => $trip,
                    'incident' => $incident,
                    'ocupados' => $ocupados,
                ];
            }
        }
        if ($ocupados === 0) {
            $emptyTrips[] = ['trip' => $trip, 'disponibles' => $disponibles];
        } elseif ($disponibles > 0 && $disponibles <= 2) {
            $lowSeats[] = ['trip' => $trip, 'ocupados' => $ocupados, 'disponibles' => $disponibles];
        }
    }

    $bookingStmt = $pdo->prepare(
        booking_select_sql() . " WHERE b.status IN ('confirmada', 'pagada')
           AND CONCAT(t.fecha, ' ', LEFT(t.hora, 5)) BETWEEN ? AND ?
         ORDER BY t.fecha, t.hora, b.pasajero"
    );
    $bookingStmt->execute([$from, $until]);
    $incomplete = [];
    foreach ($bookingStmt->fetchAll() as $row) {
        $digits = preg_replace('/\D+/', '', (string) $row['telefono']) ?? '';
        $doc = trim((string) ($row['documento'] ?? ''));
        $missing = [];
        if (strlen($digits) < 7) {
            $missing[] = 'telefono';
        }
        if (strlen($doc) < 5) {
            $missing[] = 'documento';
        }
        if ($missing === []) {
            continue;
        }
        $incomplete[] = [
            'booking' => format_booking($row),
            'missing' => $missing,
        ];
    }

    return [
        'from' => $from,
        'until' => $until,
        'lowSeats' => $lowSeats,
        'emptyTrips' => $emptyTrips,
        'incompleteBookings' => $incomplete,
        'driverIncidents' => $driverIncidents,
        'count' => count($lowSeats) + count($emptyTrips) + count($incomplete) + count($driverIncidents),
    ];
}

