<?php

declare(strict_types=1);

/** Reservas de asientos y estados de booking. */

function handle_list_bookings(): never
{
    $telefono = isset($_GET['telefono']) ? preg_replace('/\D+/', '', (string) $_GET['telefono']) : '';
    if ($telefono !== '') {
        json_response(['bookings' => bookings_by_phone($telefono)]);
    }

    require_admin();
    json_response(['bookings' => bookings_all()]);
}

function handle_create_booking(): never
{
    $body = request_json();
    $tripId = (string) ($body['tripId'] ?? $body['trip_id'] ?? '');
    $pasajero = trim((string) ($body['pasajero'] ?? ''));
    $telefono = trim((string) ($body['telefono'] ?? ''));
    $documento = preg_replace('/\s+/', '', (string) ($body['documento'] ?? '')) ?? '';
    $asientos = (int) ($body['asientos'] ?? 0);
    $user = current_user();

    if ($pasajero === '' || $telefono === '') {
        json_error('Completa nombre y teléfono');
    }
    if (strlen($documento) < 5 && $user) {
        $documento = preg_replace('/\s+/', '', (string) (get_profile($user['id'])['documento'] ?? '')) ?? '';
    }
    if (strlen($documento) < 5 || strlen($documento) > 20) {
        json_error('Documento (cédula) inválido');
    }
    if ($asientos < 1) {
        json_error('Cantidad de asientos no válida');
    }

    $pdo = db();
    $pdo->beginTransaction();

    $tripStmt = $pdo->prepare('SELECT id, asientos, precio, status FROM trips WHERE id = ? FOR UPDATE');
    $tripStmt->execute([$tripId]);
    $trip = $tripStmt->fetch();
    if (!$trip) {
        $pdo->rollBack();
        json_error('Viaje no encontrado', 404);
    }
    if (($trip['status'] ?? 'publicado') !== 'publicado') {
        $pdo->rollBack();
        json_error('Este viaje ya no admite reservas');
    }

    $usedStmt = $pdo->prepare("SELECT COALESCE(SUM(asientos), 0) FROM bookings WHERE trip_id = ? AND status IN ('confirmada', 'pagada')");
    $usedStmt->execute([$tripId]);
    $disponibles = (int) $trip['asientos'] - (int) $usedStmt->fetchColumn();
    if ($asientos > $disponibles) {
        $pdo->rollBack();
        json_error('Cantidad de asientos no válida');
    }

    $id = uuid();
    $pdo->prepare(
        'INSERT INTO bookings (id, trip_id, user_id, pasajero, telefono, documento, asientos, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    )->execute([$id, $tripId, $user['id'] ?? null, $pasajero, $telefono, $documento, $asientos, 'confirmada']);
    sync_trip_capacity($pdo, $tripId);
    $pdo->commit();

    json_response(['booking' => format_booking(fetch_booking($id))], 201);
}

function handle_delete_booking(string $id): never
{
    $pdo = db();
    $stmt = $pdo->prepare('SELECT id, trip_id FROM bookings WHERE id = ?');
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) {
        json_error('Reserva no encontrada', 404);
    }
    $pdo->prepare("UPDATE bookings SET status = 'cancelada', boarded_at = NULL WHERE id = ?")->execute([$id]);
    sync_trip_capacity($pdo, (string) $row['trip_id']);
    json_response(['ok' => true]);
}

function handle_booking_status(string $id): never
{
    $status = (string) (request_json()['status'] ?? '');
    $allowed = ['confirmada', 'pagada', 'cancelada', 'no_show'];
    if (!in_array($status, $allowed, true)) {
        json_error('Estado de reserva inválido');
    }

    $preview = fetch_booking($id);
    $user = require_trip_access((string) $preview['trip_id']);
    if (!user_is_admin($user) && !in_array($status, ['confirmada', 'no_show'], true)) {
        json_error('El conductor solo puede marcar no-show o reactivar al pasajero');
    }

    $pdo = db();
    $pdo->beginTransaction();
    $stmt = $pdo->prepare('SELECT id, trip_id, asientos, status FROM bookings WHERE id = ? FOR UPDATE');
    $stmt->execute([$id]);
    $booking = $stmt->fetch();
    if (!$booking) {
        $pdo->rollBack();
        json_error('Reserva no encontrada', 404);
    }

    $wasActive = in_array($booking['status'], ['confirmada', 'pagada'], true);
    $willActive = in_array($status, ['confirmada', 'pagada'], true);
    if ($willActive && !$wasActive) {
        $tripStmt = $pdo->prepare('SELECT asientos, status FROM trips WHERE id = ? FOR UPDATE');
        $tripStmt->execute([$booking['trip_id']]);
        $trip = $tripStmt->fetch();
        if (!$trip || !in_array($trip['status'], ['publicado', 'lleno'], true)) {
            $pdo->rollBack();
            json_error('Este viaje ya no admite reservas activas');
        }
        $usedStmt = $pdo->prepare("SELECT COALESCE(SUM(asientos), 0) FROM bookings WHERE trip_id = ? AND status IN ('confirmada', 'pagada') AND id <> ?");
        $usedStmt->execute([$booking['trip_id'], $id]);
        $disponibles = (int) $trip['asientos'] - (int) $usedStmt->fetchColumn();
        if ((int) $booking['asientos'] > $disponibles) {
            $pdo->rollBack();
            json_error('No hay cupos para reactivar esta reserva');
        }
    }

    if (in_array($status, ['no_show', 'cancelada'], true)) {
        $pdo->prepare('UPDATE bookings SET status = ?, boarded_at = NULL WHERE id = ?')->execute([$status, $id]);
    } else {
        $pdo->prepare('UPDATE bookings SET status = ? WHERE id = ?')->execute([$status, $id]);
    }
    sync_trip_capacity($pdo, (string) $booking['trip_id']);
    $pdo->commit();
    json_response(['booking' => format_booking(fetch_booking($id))]);
}

function handle_booking_rollcall(string $id): never
{
    $state = (string) (request_json()['state'] ?? '');
    if (!in_array($state, ['pendiente', 'a_bordo', 'no_show'], true)) {
        json_error('Estado de pase de lista inválido');
    }

    $preview = fetch_booking($id);
    require_trip_access((string) $preview['trip_id']);

    $pdo = db();
    $pdo->beginTransaction();
    $stmt = $pdo->prepare('SELECT id, trip_id, asientos, status, boarded_at FROM bookings WHERE id = ? FOR UPDATE');
    $stmt->execute([$id]);
    $booking = $stmt->fetch();
    if (!$booking) {
        $pdo->rollBack();
        json_error('Reserva no encontrada', 404);
    }

    $current = (string) ($booking['status'] ?? 'confirmada');
    if (!in_array($current, ['confirmada', 'pagada', 'no_show'], true)) {
        $pdo->rollBack();
        json_error('Esta reserva no entra en el pase de lista');
    }

    $nextStatus = $current;
    $boardedAt = $booking['boarded_at'] ?: null;
    $reactivating = $current === 'no_show' && $state !== 'no_show';

    if ($state === 'no_show') {
        $nextStatus = 'no_show';
        $boardedAt = null;
    } elseif ($state === 'a_bordo') {
        if ($reactivating) {
            $nextStatus = 'confirmada';
        }
        $boardedAt = (new DateTimeImmutable('now', new DateTimeZone('America/Bogota')))->format('Y-m-d H:i:s');
    } else {
        if ($reactivating) {
            $nextStatus = 'confirmada';
        }
        $boardedAt = null;
    }

    if ($reactivating) {
        $tripStmt = $pdo->prepare('SELECT asientos, status FROM trips WHERE id = ? FOR UPDATE');
        $tripStmt->execute([$booking['trip_id']]);
        $trip = $tripStmt->fetch();
        if (!$trip || in_array($trip['status'], ['finalizado', 'cancelado'], true)) {
            $pdo->rollBack();
            json_error('Este viaje ya cerró');
        }
        $usedStmt = $pdo->prepare("SELECT COALESCE(SUM(asientos), 0) FROM bookings WHERE trip_id = ? AND status IN ('confirmada', 'pagada') AND id <> ?");
        $usedStmt->execute([$booking['trip_id'], $id]);
        $disponibles = (int) $trip['asientos'] - (int) $usedStmt->fetchColumn();
        if ((int) $booking['asientos'] > $disponibles) {
            $pdo->rollBack();
            json_error('No hay cupos para reactivar esta reserva');
        }
    }

    $pdo->prepare('UPDATE bookings SET status = ?, boarded_at = ? WHERE id = ?')
        ->execute([$nextStatus, $boardedAt, $id]);
    sync_trip_capacity($pdo, (string) $booking['trip_id']);
    $pdo->commit();
    json_response(['booking' => format_booking(fetch_booking($id))]);
}

function format_booking(array $row): array
{
    $booking = [
        'id' => $row['id'],
        'tripId' => $row['trip_id'],
        'pasajero' => $row['pasajero'],
        'telefono' => $row['telefono'],
        'documento' => $row['documento'] ?? null,
        'asientos' => (int) $row['asientos'],
        'status' => $row['status'] ?? 'confirmada',
        'aBordo' => !empty($row['boarded_at']) && ($row['status'] ?? '') !== 'no_show',
        'boardedAt' => $row['boarded_at'] ?? null,
        'createdAt' => $row['created_at'],
    ];
    if (isset($row['origen'])) {
        $booking['trip'] = format_trip([
            'id' => $row['trip_id'],
            'origen' => $row['origen'],
            'destino' => $row['destino'],
            'fecha' => $row['fecha'],
            'hora' => $row['hora'],
            'asientos' => $row['trip_asientos'],
            'precio' => $row['precio'],
            'conductor' => $row['conductor'],
            'placa' => $row['placa'],
            'vehiculo' => $row['vehiculo'],
            'notas' => $row['notas'] ?? null,
            'status' => $row['trip_status'] ?? 'publicado',
            'created_at' => $row['trip_created_at'] ?? $row['created_at'],
            'ocupados' => $row['ocupados'] ?? 0,
        ]);
    }
    return $booking;
}

function fetch_booking(string $id): array
{
    $stmt = db()->prepare(
        'SELECT b.id, b.trip_id, b.pasajero, b.telefono, b.documento, b.asientos, b.status, b.boarded_at, b.created_at
         FROM bookings b WHERE b.id = ?'
    );
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) {
        json_error('Reserva no encontrada', 404);
    }
    return $row;
}

function booking_select_sql(): string
{
    return 'SELECT b.id, b.trip_id, b.pasajero, b.telefono, COALESCE(NULLIF(b.documento, ""), p.documento) AS documento,
                   b.asientos, b.status, b.boarded_at, b.created_at,
                   t.origen, t.destino, t.fecha, t.hora, t.asientos AS trip_asientos, t.precio,
                   t.conductor, t.placa, t.vehiculo, t.notas, t.status AS trip_status, t.created_at AS trip_created_at
            FROM bookings b
            INNER JOIN trips t ON t.id = b.trip_id
            LEFT JOIN profiles p ON p.id = b.user_id';
}

function bookings_all(): array
{
    $rows = db()->query(booking_select_sql() . ' ORDER BY t.fecha, t.hora, b.created_at DESC')->fetchAll();
    return array_map('format_booking', $rows);
}

function bookings_by_phone(string $digits): array
{
    $stmt = db()->prepare(
        booking_select_sql() . ' WHERE REPLACE(REPLACE(REPLACE(b.telefono, " ", ""), "-", ""), ".", "") LIKE ? ORDER BY t.fecha, t.hora'
    );
    $stmt->execute(['%' . $digits . '%']);
    $rows = $stmt->fetchAll();
    $target = $digits;
    $filtered = array_values(array_filter($rows, static function (array $row) use ($target) {
        return preg_replace('/\D+/', '', (string) $row['telefono']) === $target;
    }));
    return array_map('format_booking', $filtered);
}

