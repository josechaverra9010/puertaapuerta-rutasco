<?php

declare(strict_types=1);

/** Panel del conductor: salidas asignadas, manifiesto y estados. */

const DRIVER_HISTORY_DAYS = 14;
const DRIVER_HISTORY_WEEK_DAYS = 7;

function driver_trip_assignment_clause(): string
{
    return '(t.driver_id = ? OR t.placa IN (SELECT placa FROM fleet WHERE user_id = ?) OR (? <> \'\' AND LOWER(TRIM(t.conductor)) = ?))';
}

function driver_assignment_bind(string $userId): array
{
    $profile = get_profile($userId);
    $nombre = mb_strtolower(trim((string) ($profile['nombre'] ?? '')), 'UTF-8');

    return [$userId, $userId, $nombre, $nombre];
}

function handle_driver_board(): never
{
    $user = require_staff();
    if (!user_is_admin($user) && !in_array('conductor', $user['roles'] ?? user_roles($user['id']), true)) {
        json_error('Acceso restringido a conductores', 403);
    }

    $tz = new DateTimeZone('America/Bogota');
    $now = new DateTimeImmutable('now', $tz);
    $hoy = $now->format('Y-m-d');
    $desde = $now->modify('-1 day')->format('Y-m-d');

    $trips = driver_assigned_trips($user['id'], $desde);
    $todayTrips = array_values(array_filter(
        $trips,
        static fn(array $t) => $t['fecha'] === $hoy && !in_array($t['status'], ['cancelado', 'finalizado'], true)
    ));

    $seatsToday = 0;
    $revenueToday = 0;
    $next = null;
    foreach ($trips as $trip) {
        $live = in_array($trip['status'], ['publicado', 'lleno', 'en_curso'], true);
        if ($live && $next === null) {
            $next = $trip;
        }
        if ($trip['fecha'] === $hoy && $live) {
            $seatsToday += (int) $trip['ocupados'];
            $revenueToday += (int) $trip['ocupados'] * (int) $trip['precio'];
        }
    }

    $units = db()->prepare(
        'SELECT id, conductor, telefono, placa, vehiculo, asientos, activo, user_id, created_at
         FROM fleet WHERE user_id = ? ORDER BY placa'
    );
    $units->execute([$user['id']]);

    json_response([
        'today' => $hoy,
        'operator' => operator_contact(),
        'history' => driver_trip_history($user['id'], $now),
        'stats' => [
            'tripsToday' => count($todayTrips),
            'seatsToday' => $seatsToday,
            'revenueToday' => $revenueToday,
            'upcoming' => count(array_filter(
                $trips,
                static fn(array $t) => $t['fecha'] >= $hoy && in_array($t['status'], ['publicado', 'lleno', 'en_curso'], true)
            )),
        ],
        'units' => array_map('format_fleet', $units->fetchAll()),
        'nextTrip' => $next ? driver_trip_payload($next) : null,
        'trips' => array_map('driver_trip_payload', $trips),
    ]);
}

function require_trip_access(string $tripId): array
{
    $user = require_staff();
    if (user_is_admin($user)) {
        return $user;
    }
    $trip = fetch_trip($tripId);
    if (!driver_owns_trip($user['id'], $trip)) {
        json_error('Este viaje no está asignado a ti', 403);
    }
    return $user;
}

function driver_owns_trip(string $userId, array $trip): bool
{
    if (!empty($trip['driver_id']) && $trip['driver_id'] === $userId) {
        return true;
    }
    $placa = normalize_placa((string) ($trip['placa'] ?? ''));
    if ($placa !== '') {
        $stmt = db()->prepare('SELECT 1 FROM fleet WHERE user_id = ? AND placa = ? LIMIT 1');
        $stmt->execute([$userId, $placa]);
        if ($stmt->fetch()) {
            return true;
        }
    }
    $profile = get_profile($userId);
    $nombre = mb_strtolower(trim((string) ($profile['nombre'] ?? '')), 'UTF-8');
    $conductor = mb_strtolower(trim((string) ($trip['conductor'] ?? '')), 'UTF-8');
    return $nombre !== '' && $nombre === $conductor;
}

function driver_assigned_trips(string $userId, string $desde): array
{
    $sql = 'SELECT ' . trip_row_columns() . ',
                   COALESCE(o.ocupados, 0) AS ocupados
            FROM trips t
            LEFT JOIN ' . ocupados_join_sql() . ' o ON o.trip_id = t.id
            WHERE t.status <> \'cancelado\'
              AND (t.fecha >= ? OR t.status = \'en_curso\')
              AND ' . driver_trip_assignment_clause() . '
            ORDER BY t.fecha, t.hora';
    $stmt = db()->prepare($sql);
    $stmt->execute([$desde, ...driver_assignment_bind($userId)]);
    return $stmt->fetchAll();
}

function driver_history_item(array $row, array $breakdown): array
{
    $trip = format_trip($row);
    $asientos = (int) ($breakdown['asientos'] ?? $row['ocupados']);

    return [
        'trip' => $trip,
        'asientos' => $asientos,
        'recaudo' => (int) ($breakdown['esperado'] ?? $asientos * (int) $trip['precio']),
        'breakdown' => [
            'esperado' => (int) ($breakdown['esperado'] ?? 0),
            'anticipado' => (int) ($breakdown['anticipado'] ?? 0),
            'efectivoCobrado' => (int) ($breakdown['efectivoCobrado'] ?? 0),
            'efectivoPendiente' => (int) ($breakdown['efectivoPendiente'] ?? 0),
            'recaudoReal' => (int) ($breakdown['recaudoReal'] ?? 0),
            'faltante' => (int) ($breakdown['faltante'] ?? 0),
        ],
    ];
}

function driver_history_totals(array $items): array
{
    $trips = count($items);
    $seats = 0;
    $revenue = 0;
    $breakdowns = [];
    foreach ($items as $item) {
        $seats += (int) $item['asientos'];
        $revenue += (int) $item['recaudo'];
        if (!empty($item['breakdown'])) {
            $breakdowns[] = $item['breakdown'];
        }
    }
    $pay = $breakdowns !== [] ? sum_payment_breakdowns($breakdowns) : [];

    return [
        'trips' => $trips,
        'seats' => $seats,
        'revenue' => $revenue,
        'recaudoReal' => (int) ($pay['recaudoReal'] ?? $revenue),
        'anticipado' => (int) ($pay['anticipado'] ?? 0),
        'efectivoCobrado' => (int) ($pay['efectivoCobrado'] ?? 0),
        'faltante' => (int) ($pay['faltante'] ?? 0),
    ];
}

function driver_trip_history(string $userId, DateTimeImmutable $now): array
{
    $hoy = $now->format('Y-m-d');
    $from = $now->modify('-' . DRIVER_HISTORY_DAYS . ' days')->format('Y-m-d');
    $weekFrom = $now->modify('-' . DRIVER_HISTORY_WEEK_DAYS . ' days')->format('Y-m-d');

    $sql = 'SELECT ' . trip_row_columns() . ',
                   COALESCE(o.ocupados, 0) AS ocupados
            FROM trips t
            LEFT JOIN ' . ocupados_join_sql() . ' o ON o.trip_id = t.id
            WHERE t.status = \'finalizado\'
              AND t.fecha BETWEEN ? AND ?
              AND ' . driver_trip_assignment_clause() . '
            ORDER BY t.fecha DESC, t.hora DESC';
    $stmt = db()->prepare($sql);
    $stmt->execute([$from, $hoy, ...driver_assignment_bind($userId)]);
    $rows = $stmt->fetchAll();
    $breakdownMap = trips_payment_breakdown_map(array_map(static fn(array $r) => (string) $r['id'], $rows));
    $items = array_map(
        static fn(array $row) => driver_history_item($row, $breakdownMap[(string) $row['id']] ?? []),
        $rows
    );
    $weekItems = array_values(array_filter(
        $items,
        static fn(array $item) => (string) $item['trip']['fecha'] >= $weekFrom
    ));

    return [
        'days' => DRIVER_HISTORY_DAYS,
        'weekDays' => DRIVER_HISTORY_WEEK_DAYS,
        'from' => $from,
        'weekFrom' => $weekFrom,
        'to' => $hoy,
        'trips' => $items,
        'totals' => driver_history_totals($items),
        'weekTotals' => driver_history_totals($weekItems),
    ];
}

function driver_trip_payload(array $row): array
{
    $trip = format_trip($row);
    $stmt = db()->prepare(
        booking_select_sql() . " WHERE b.trip_id = ? AND b.status IN ('confirmada', 'pagada', 'no_show')
         ORDER BY CASE WHEN b.status = 'no_show' THEN 2 WHEN b.boarded_at IS NOT NULL THEN 1 ELSE 0 END, b.pasajero, b.created_at"
    );
    $stmt->execute([$row['id']]);
    $passengers = array_map('format_booking', $stmt->fetchAll());
    $activos = array_values(array_filter(
        $passengers,
        static fn(array $p) => in_array($p['status'] ?? 'confirmada', ['confirmada', 'pagada'], true)
    ));
    $asientos = array_sum(array_map(static fn(array $b) => (int) $b['asientos'], $activos));

    return [
        'trip' => $trip,
        'passengers' => $passengers,
        'summary' => [
            'pasajeros' => count($activos),
            'asientos' => $asientos,
            'cupos' => (int) $trip['asientos'],
            'disponibles' => max(0, (int) $trip['asientos'] - $asientos),
            'total' => $asientos * (int) $trip['precio'],
        ],
    ];
}

function handle_driver_incident(string $tripId): never
{
    $user = require_trip_access($tripId);
    if (user_is_admin($user)) {
        json_error('Solo el conductor asignado puede reportar que no puede ir', 403);
    }

    $body = request_json();
    $reason = (string) ($body['reason'] ?? '');
    if (!in_array($reason, driver_incident_reasons(), true)) {
        json_error('Motivo inválido');
    }
    $note = trim((string) ($body['note'] ?? ''));
    if ($reason === 'otro' && $note === '') {
        json_error('Describe el motivo');
    }
    if (mb_strlen($note) > 500) {
        json_error('La nota es demasiado larga');
    }

    $trip = fetch_trip($tripId);
    if (in_array($trip['status'] ?? '', ['cancelado', 'finalizado'], true)) {
        json_error('Este viaje ya no está activo');
    }

    $tz = new DateTimeZone('America/Bogota');
    $at = (new DateTimeImmutable('now', $tz))->format('Y-m-d H:i:s');

    db()->prepare(
        'UPDATE trips SET driver_incident_reason = ?, driver_incident_note = ?, driver_incident_at = ?, driver_incident_by = ?
         WHERE id = ?'
    )->execute([
        $reason,
        $note !== '' ? $note : null,
        $at,
        $user['id'],
        $tripId,
    ]);

    json_response(['trip' => format_trip(fetch_trip($tripId))]);
}

function driver_allowed_trip_status(string $current, string $next): bool
{
    if ($current === $next) {
        return true;
    }
    if (in_array($current, ['publicado', 'lleno'], true) && $next === 'en_curso') {
        return true;
    }
    if ($current === 'en_curso' && $next === 'finalizado') {
        return true;
    }
    return false;
}
