<?php

declare(strict_types=1);

/** Catálogo de conductores y vehículos. */

function handle_list_fleet(): never
{
    require_admin();
    $all = isset($_GET['all']) && $_GET['all'] !== '0';
    $sql = 'SELECT id, conductor, telefono, placa, vehiculo, asientos, activo, user_id, created_at FROM fleet';
    if (!$all) {
        $sql .= ' WHERE activo = 1';
    }
    $sql .= ' ORDER BY conductor, placa';
    $rows = db()->query($sql)->fetchAll();
    json_response(['fleet' => array_map('format_fleet', $rows)]);
}

function handle_create_fleet(): never
{
    require_admin();
    $unit = parse_fleet_body(request_json());
    $dup = db()->prepare('SELECT id FROM fleet WHERE placa = ?');
    $dup->execute([$unit['placa']]);
    if ($dup->fetch()) {
        json_error('Ya existe una unidad con esa placa');
    }
    $id = uuid();
    db()->prepare(
        'INSERT INTO fleet (id, conductor, telefono, placa, vehiculo, asientos, activo, user_id) VALUES (?, ?, ?, ?, ?, ?, 1, ?)'
    )->execute([$id, $unit['conductor'], $unit['telefono'], $unit['placa'], $unit['vehiculo'], $unit['asientos'], $unit['user_id']]);
    json_response(['fleet' => format_fleet(fetch_fleet($id))], 201);
}

function handle_update_fleet(string $id): never
{
    require_admin();
    $row = fetch_fleet($id);
    $body = request_json();
    $unit = parse_fleet_body([
        'conductor' => $body['conductor'] ?? $row['conductor'],
        'telefono' => array_key_exists('telefono', $body) ? $body['telefono'] : ($row['telefono'] ?? ''),
        'placa' => $body['placa'] ?? $row['placa'],
        'vehiculo' => $body['vehiculo'] ?? $row['vehiculo'],
        'asientos' => $body['asientos'] ?? $row['asientos'],
        'userId' => array_key_exists('userId', $body) || array_key_exists('user_id', $body)
            ? ($body['userId'] ?? $body['user_id'])
            : ($row['user_id'] ?? null),
    ]);
    $activo = array_key_exists('activo', $body) ? ((int) $body['activo'] ? 1 : 0) : (int) $row['activo'];
    $dup = db()->prepare('SELECT id FROM fleet WHERE placa = ? AND id <> ?');
    $dup->execute([$unit['placa'], $id]);
    if ($dup->fetch()) {
        json_error('Ya existe una unidad con esa placa');
    }
    db()->prepare(
        'UPDATE fleet SET conductor = ?, telefono = ?, placa = ?, vehiculo = ?, asientos = ?, activo = ?, user_id = ? WHERE id = ?'
    )->execute([$unit['conductor'], $unit['telefono'], $unit['placa'], $unit['vehiculo'], $unit['asientos'], $activo, $unit['user_id'], $id]);
    json_response(['fleet' => format_fleet(fetch_fleet($id))]);
}

function handle_delete_fleet(string $id): never
{
    require_admin();
    fetch_fleet($id);
    db()->prepare('UPDATE fleet SET activo = 0 WHERE id = ?')->execute([$id]);
    json_response(['ok' => true]);
}

function parse_fleet_body(array $body): array
{
    $conductor = trim((string) ($body['conductor'] ?? ''));
    $vehiculo = trim((string) ($body['vehiculo'] ?? ''));
    $placa = normalize_placa((string) ($body['placa'] ?? ''));
    $telefono = trim((string) ($body['telefono'] ?? ''));
    $asientos = (int) ($body['asientos'] ?? 4);
    if ($conductor === '' || $vehiculo === '') {
        json_error('Completa conductor y vehículo');
    }
    if (strlen($placa) < 5 || strlen($placa) > 7) {
        json_error('Placa inválida');
    }
    if ($asientos < 1 || $asientos > 8) {
        json_error('Asientos entre 1 y 8');
    }
    return [
        'conductor' => $conductor,
        'vehiculo' => $vehiculo,
        'placa' => $placa,
        'telefono' => $telefono !== '' ? $telefono : null,
        'asientos' => $asientos,
        'user_id' => resolve_fleet_user_id($body['userId'] ?? $body['user_id'] ?? null),
    ];
}

function resolve_fleet_user_id(mixed $raw): ?string
{
    $userId = trim((string) ($raw ?? ''));
    if ($userId === '' || $userId === 'none') {
        return null;
    }
    if (!preg_match('/^[0-9a-f-]{36}$/i', $userId)) {
        json_error('Cuenta de conductor inválida');
    }
    $stmt = db()->prepare('SELECT id FROM users WHERE id = ?');
    $stmt->execute([$userId]);
    if (!$stmt->fetch()) {
        json_error('Usuario no encontrado', 404);
    }
    db()->prepare('INSERT IGNORE INTO user_roles (id, user_id, role) VALUES (?, ?, ?)')
        ->execute([uuid(), $userId, 'conductor']);
    return $userId;
}

function normalize_placa(string $placa): string
{
    return strtoupper(preg_replace('/[^A-Z0-9]/i', '', $placa) ?? '');
}

function resolve_trip_fleet(array $body): array
{
    $fleetId = trim((string) ($body['fleetId'] ?? $body['fleet_id'] ?? ''));
    if ($fleetId !== '' && preg_match('/^[0-9a-f-]{36}$/i', $fleetId)) {
        $row = fetch_fleet($fleetId);
        if (!(int) $row['activo']) {
            json_error('Esa unidad está inactiva');
        }
        return [
            'conductor' => (string) $row['conductor'],
            'placa' => (string) $row['placa'],
            'vehiculo' => (string) $row['vehiculo'],
            'user_id' => $row['user_id'] ?? null,
        ];
    }
    return [
        'conductor' => trim((string) ($body['conductor'] ?? '')),
        'placa' => normalize_placa((string) ($body['placa'] ?? '')),
        'vehiculo' => trim((string) ($body['vehiculo'] ?? '')),
        'user_id' => resolve_fleet_user_id($body['userId'] ?? $body['user_id'] ?? null),
    ];
}

function remember_fleet(string $conductor, string $placa, string $vehiculo, int $asientos): void
{
    $placa = normalize_placa($placa);
    if ($placa === '' || $conductor === '' || $vehiculo === '') {
        return;
    }
    $stmt = db()->prepare('SELECT id FROM fleet WHERE placa = ?');
    $stmt->execute([$placa]);
    $id = $stmt->fetchColumn();
    if ($id) {
        db()->prepare('UPDATE fleet SET conductor = ?, vehiculo = ?, activo = 1 WHERE id = ?')
            ->execute([$conductor, $vehiculo, $id]);
        return;
    }
    db()->prepare(
        'INSERT INTO fleet (id, conductor, placa, vehiculo, asientos, activo) VALUES (?, ?, ?, ?, ?, 1)'
    )->execute([uuid(), $conductor, $placa, $vehiculo, max(1, min(8, $asientos))]);
}

function fetch_fleet(string $id): array
{
    $stmt = db()->prepare(
        'SELECT id, conductor, telefono, placa, vehiculo, asientos, activo, user_id, created_at FROM fleet WHERE id = ?'
    );
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) {
        json_error('Unidad no encontrada', 404);
    }
    return $row;
}

function format_fleet(array $row): array
{
    return [
        'id' => $row['id'],
        'conductor' => $row['conductor'],
        'telefono' => $row['telefono'] ?? null,
        'placa' => $row['placa'],
        'vehiculo' => $row['vehiculo'],
        'asientos' => (int) $row['asientos'],
        'activo' => (int) $row['activo'] === 1,
        'userId' => $row['user_id'] ?? null,
        'createdAt' => $row['created_at'],
    ];
}

