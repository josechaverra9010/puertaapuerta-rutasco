<?php

declare(strict_types=1);

/** Viajes: listado, publicación, edición y estados. */

function trip_row_columns(): string
{
    return 't.id, t.origen, t.destino, t.fecha, t.hora, t.asientos, t.precio,
            t.conductor, t.placa, t.vehiculo, t.notas, t.status, t.created_at, t.driver_id,
            t.driver_incident_reason, t.driver_incident_note, t.driver_incident_at, t.driver_incident_by';
}

function clear_driver_incident(PDO $pdo, string $tripId): void
{
    $pdo->prepare(
        'UPDATE trips SET driver_incident_reason = NULL, driver_incident_note = NULL,
         driver_incident_at = NULL, driver_incident_by = NULL WHERE id = ?'
    )->execute([$tripId]);
}

function driver_incident_reasons(): array
{
    return ['falla_mecanica', 'trancon', 'salud', 'otro'];
}

function format_driver_incident(array $row): ?array
{
    if (empty($row['driver_incident_at'])) {
        return null;
    }

    return [
        'reason' => (string) $row['driver_incident_reason'],
        'note' => $row['driver_incident_note'] ? (string) $row['driver_incident_note'] : null,
        'at' => (string) $row['driver_incident_at'],
        'by' => $row['driver_incident_by'] ?? null,
    ];
}

function handle_list_trips(): never
{
    $rows = db()->query(
        'SELECT ' . trip_row_columns() . ',
                COALESCE(o.ocupados, 0) AS ocupados
         FROM trips t
         LEFT JOIN ' . ocupados_join_sql() . ' o ON o.trip_id = t.id
         ORDER BY t.fecha, t.hora'
    )->fetchAll();

    json_response(['trips' => array_map('format_trip', $rows)]);
}

function handle_create_trip(): never
{
    $user = require_admin();
    $body = request_json();

    $origen = trim((string) ($body['origen'] ?? ''));
    $destino = trim((string) ($body['destino'] ?? ''));
    $fecha = (string) ($body['fecha'] ?? '');
    $hora = (string) ($body['hora'] ?? '');
    $asientos = (int) ($body['asientos'] ?? 0);
    $precio = (int) ($body['precio'] ?? 0);
    $fleet = resolve_trip_fleet($body);
    $conductor = $fleet['conductor'];
    $placa = $fleet['placa'];
    $vehiculo = $fleet['vehiculo'];
    $driverId = $fleet['user_id'];
    $notas = trim((string) ($body['notas'] ?? ''));

    if ($origen === '' || $destino === '' || $origen === $destino) {
        json_error('Selecciona origen y destino distintos');
    }
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $fecha)) {
        json_error('Selecciona la fecha');
    }
    if (!preg_match('/^\d{2}:\d{2}$/', $hora)) {
        json_error('Hora inválida');
    }
    if ($asientos < 1 || $asientos > 8) {
        json_error('Asientos entre 1 y 8');
    }
    if ($precio < 1000) {
        json_error('Precio mínimo $1.000');
    }
    if ($conductor === '' || $placa === '' || $vehiculo === '') {
        json_error('Completa los datos del conductor y vehículo');
    }

    $id = uuid();
    db()->prepare(
        'INSERT INTO trips (id, origen, destino, fecha, hora, asientos, precio, conductor, placa, vehiculo, notas, driver_id, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )->execute([
        $id,
        $origen,
        $destino,
        $fecha,
        $hora,
        $asientos,
        $precio,
        $conductor,
        $placa,
        $vehiculo,
        $notas !== '' ? $notas : null,
        $driverId,
        $user['id'],
    ]);
    remember_fleet($conductor, $placa, $vehiculo, $asientos);

    json_response(['trip' => format_trip(fetch_trip($id))], 201);
}

function handle_update_trip(string $id): never
{
    require_admin();
    $body = request_json();
    $row = fetch_trip($id);

    $origen = array_key_exists('origen', $body) ? trim((string) $body['origen']) : (string) $row['origen'];
    $destino = array_key_exists('destino', $body) ? trim((string) $body['destino']) : (string) $row['destino'];
    $fecha = array_key_exists('fecha', $body) ? (string) $body['fecha'] : (string) $row['fecha'];
    $horaRaw = array_key_exists('hora', $body) ? (string) $body['hora'] : (string) $row['hora'];
    $hora = substr($horaRaw, 0, 5);
    $asientos = array_key_exists('asientos', $body) ? (int) $body['asientos'] : (int) $row['asientos'];
    $precio = array_key_exists('precio', $body) ? (int) $body['precio'] : (int) $row['precio'];
    $fleet = resolve_trip_fleet([
        'fleetId' => $body['fleetId'] ?? $body['fleet_id'] ?? '',
        'conductor' => $body['conductor'] ?? $row['conductor'],
        'placa' => $body['placa'] ?? $row['placa'],
        'vehiculo' => $body['vehiculo'] ?? $row['vehiculo'],
    ]);
    $conductor = $fleet['conductor'];
    $placa = $fleet['placa'];
    $vehiculo = $fleet['vehiculo'];
    $driverId = $fleet['user_id'] ?? ($row['driver_id'] ?? null);
    $notas = array_key_exists('notas', $body)
        ? trim((string) $body['notas'])
        : (string) ($row['notas'] ?? '');

    if ($origen === '' || $destino === '' || $origen === $destino) {
        json_error('Selecciona origen y destino distintos');
    }
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $fecha)) {
        json_error('Fecha inválida');
    }
    if (!preg_match('/^\d{2}:\d{2}$/', $hora)) {
        json_error('Hora inválida');
    }
    if ($asientos < 1 || $asientos > 8) {
        json_error('Asientos entre 1 y 8');
    }
    if ($precio < 1000) {
        json_error('Precio mínimo $1.000');
    }
    if ($conductor === '' || $placa === '' || $vehiculo === '') {
        json_error('Completa los datos del conductor y vehículo');
    }

    $ocupadosStmt = db()->prepare(
        "SELECT COALESCE(SUM(asientos), 0) FROM bookings WHERE trip_id = ? AND status IN ('confirmada', 'pagada')"
    );
    $ocupadosStmt->execute([$id]);
    $ocupados = (int) $ocupadosStmt->fetchColumn();
    if ($asientos < $ocupados) {
        json_error("Hay {$ocupados} asientos reservados. No puedes bajar los cupos por debajo de eso.");
    }

    $pdo = db();
    $reassigned =
        $conductor !== (string) $row['conductor']
        || normalize_placa($placa) !== normalize_placa((string) $row['placa'])
        || (string) ($driverId ?? '') !== (string) ($row['driver_id'] ?? '');
    $clearIncident = $reassigned || !empty($body['clearDriverIncident']);

    $pdo->prepare(
        'UPDATE trips SET origen = ?, destino = ?, fecha = ?, hora = ?, asientos = ?, precio = ?, conductor = ?, placa = ?, vehiculo = ?, notas = ?, driver_id = ?
         WHERE id = ?'
    )->execute([
        $origen,
        $destino,
        $fecha,
        $hora,
        $asientos,
        $precio,
        $conductor,
        $placa,
        $vehiculo,
        $notas !== '' ? $notas : null,
        $driverId,
        $id,
    ]);
    if ($clearIncident) {
        clear_driver_incident($pdo, $id);
    }
    remember_fleet($conductor, $placa, $vehiculo, $asientos);

    sync_trip_capacity($pdo, $id);
    json_response(['trip' => format_trip(fetch_trip($id))]);
}

function handle_delete_trip(string $id): never
{
    require_admin();
    $stmt = db()->prepare('DELETE FROM trips WHERE id = ?');
    $stmt->execute([$id]);
    if ($stmt->rowCount() === 0) {
        json_error('Viaje no encontrado', 404);
    }
    json_response(['ok' => true]);
}

function handle_trip_status(string $id): never
{
    $user = require_trip_access($id);
    $status = (string) (request_json()['status'] ?? '');
    $allowed = ['publicado', 'lleno', 'en_curso', 'finalizado', 'cancelado'];
    if (!in_array($status, $allowed, true)) {
        json_error('Estado de viaje inválido');
    }
    if (!user_is_admin($user)) {
        $current = (string) (fetch_trip($id)['status'] ?? 'publicado');
        if (!driver_allowed_trip_status($current, $status)) {
            json_error('El conductor solo puede iniciar o finalizar el viaje');
        }
    }

    $pdo = db();
    $pdo->beginTransaction();
    $stmt = $pdo->prepare('SELECT id, status FROM trips WHERE id = ? FOR UPDATE');
    $stmt->execute([$id]);
    $trip = $stmt->fetch();
    if (!$trip) {
        $pdo->rollBack();
        json_error('Viaje no encontrado', 404);
    }

    $pdo->prepare('UPDATE trips SET status = ? WHERE id = ?')->execute([$status, $id]);
    if ($status === 'cancelado') {
        clear_driver_incident($pdo, $id);
        $pdo->prepare("UPDATE bookings SET status = 'cancelada' WHERE trip_id = ? AND status IN ('confirmada', 'pagada')")
            ->execute([$id]);
    }
    if ($status === 'finalizado') {
        clear_driver_incident($pdo, $id);
    }
    if ($status === 'publicado' || $status === 'lleno') {
        sync_trip_capacity($pdo, $id);
    }
    $pdo->commit();
    json_response(['trip' => format_trip(fetch_trip($id))]);
}

function format_trip(array $row): array
{
    $hora = substr((string) $row['hora'], 0, 5);
    return [
        'id' => $row['id'],
        'origen' => $row['origen'],
        'destino' => $row['destino'],
        'fecha' => $row['fecha'],
        'hora' => $hora,
        'asientos' => (int) $row['asientos'],
        'precio' => (int) $row['precio'],
        'conductor' => $row['conductor'],
        'placa' => $row['placa'],
        'vehiculo' => $row['vehiculo'],
        'notas' => $row['notas'] ?: null,
        'status' => $row['status'] ?? 'publicado',
        'driverId' => $row['driver_id'] ?? null,
        'driverIncident' => format_driver_incident($row),
        'createdAt' => $row['created_at'],
        'ocupados' => (int) ($row['ocupados'] ?? 0),
    ];
}

function fetch_trip(string $id): array
{
    $stmt = db()->prepare(
        'SELECT ' . trip_row_columns() . ',
                COALESCE(o.ocupados, 0) AS ocupados
         FROM trips t
         LEFT JOIN ' . ocupados_join_sql() . ' o ON o.trip_id = t.id
         WHERE t.id = ?'
    );
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) {
        json_error('Viaje no encontrado', 404);
    }
    return $row;
}

function ocupados_join_sql(): string
{
    return "(
           SELECT trip_id, SUM(asientos) AS ocupados
           FROM bookings
           WHERE status IN ('confirmada', 'pagada')
           GROUP BY trip_id
         )";
}

function sync_trip_capacity(PDO $pdo, string $tripId): void
{
    $stmt = $pdo->prepare('SELECT asientos, status FROM trips WHERE id = ?');
    $stmt->execute([$tripId]);
    $trip = $stmt->fetch();
    if (!$trip || !in_array($trip['status'], ['publicado', 'lleno'], true)) {
        return;
    }
    $used = $pdo->prepare("SELECT COALESCE(SUM(asientos), 0) FROM bookings WHERE trip_id = ? AND status IN ('confirmada', 'pagada')");
    $used->execute([$tripId]);
    $ocupados = (int) $used->fetchColumn();
    $next = $ocupados >= (int) $trip['asientos'] ? 'lleno' : 'publicado';
    if ($next !== $trip['status']) {
        $pdo->prepare('UPDATE trips SET status = ? WHERE id = ?')->execute([$next, $tripId]);
    }
}

