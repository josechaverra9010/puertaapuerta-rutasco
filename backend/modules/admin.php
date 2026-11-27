<?php

declare(strict_types=1);

/** Panel admin: overview, usuarios y roles. */

function handle_admin_overview(): never
{
    require_admin();
    $pdo = db();
    $hoy = (new DateTimeImmutable('today'))->format('Y-m-d');

    $users = (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
    $admins = (int) $pdo->query("SELECT COUNT(DISTINCT user_id) FROM user_roles WHERE role = 'admin'")->fetchColumn();
    $trips = (int) $pdo->query("SELECT COUNT(*) FROM trips WHERE status <> 'cancelado'")->fetchColumn();
    $upcomingStmt = $pdo->prepare("SELECT COUNT(*) FROM trips WHERE fecha >= ? AND status IN ('publicado', 'lleno', 'en_curso')");
    $upcomingStmt->execute([$hoy]);
    $upcoming = (int) $upcomingStmt->fetchColumn();

    $bookings = (int) $pdo->query("SELECT COUNT(*) FROM bookings WHERE status IN ('confirmada', 'pagada')")->fetchColumn();
    $seatsBooked = (int) $pdo->query("SELECT COALESCE(SUM(asientos), 0) FROM bookings WHERE status IN ('confirmada', 'pagada')")->fetchColumn();
    $seatsTotal = (int) $pdo->query("SELECT COALESCE(SUM(asientos), 0) FROM trips WHERE status <> 'cancelado'")->fetchColumn();
    $revenue = (int) $pdo->query(
        "SELECT COALESCE(SUM(b.asientos * t.precio), 0)
         FROM bookings b INNER JOIN trips t ON t.id = b.trip_id
         WHERE b.status IN ('confirmada', 'pagada')"
    )->fetchColumn();
    $periods = revenue_periods($pdo, $hoy);

    $routes = $pdo->query(
        "SELECT t.origen, t.destino,
                COUNT(DISTINCT t.id) AS viajes,
                COALESCE(SUM(CASE WHEN b.status IN ('confirmada', 'pagada') THEN b.asientos ELSE 0 END), 0) AS asientos,
                COALESCE(SUM(CASE WHEN b.status IN ('confirmada', 'pagada') THEN b.asientos * t.precio ELSE 0 END), 0) AS ingresos
         FROM trips t
         LEFT JOIN bookings b ON b.trip_id = t.id
         WHERE t.status <> 'cancelado'
         GROUP BY t.origen, t.destino
         ORDER BY ingresos DESC, viajes DESC
         LIMIT 8"
    )->fetchAll();

    json_response([
        'stats' => [
            'users' => $users,
            'admins' => $admins,
            'pasajeros' => $users,
            'trips' => $trips,
            'upcomingTrips' => $upcoming,
            'bookings' => $bookings,
            'seatsBooked' => $seatsBooked,
            'seatsTotal' => $seatsTotal,
            'occupancy' => $seatsTotal > 0 ? (int) round(($seatsBooked / $seatsTotal) * 100) : 0,
            'revenue' => $revenue,
            'revenueToday' => $periods['today']['ingresos'],
        ],
        'periods' => $periods,
        'routes' => array_map(static function (array $row) {
            return [
                'origen' => $row['origen'],
                'destino' => $row['destino'],
                'viajes' => (int) $row['viajes'],
                'asientos' => (int) $row['asientos'],
                'ingresos' => (int) $row['ingresos'],
            ];
        }, $routes),
        'upcomingTrips' => array_map('format_trip', upcoming_trips($hoy, 8)),
        'recentBookings' => array_slice(bookings_all(), 0, 8),
        'users' => list_admin_users(),
        'alerts' => admin_day_alerts($pdo),
    ]);
}

function handle_admin_users(): never
{
    require_admin();
    json_response(['users' => list_admin_users()]);
}

function handle_toggle_admin(string $userId): never
{
    $actor = require_admin();
    $body = request_json();
    $grant = (bool) ($body['grant'] ?? false);

    $exists = db()->prepare('SELECT id FROM users WHERE id = ?');
    $exists->execute([$userId]);
    if (!$exists->fetch()) {
        json_error('Usuario no encontrado', 404);
    }

    if ($grant) {
        db()->prepare('INSERT IGNORE INTO user_roles (id, user_id, role) VALUES (?, ?, ?)')
            ->execute([uuid(), $userId, 'admin']);
        json_response(['ok' => true, 'users' => list_admin_users()]);
    }

    $admins = (int) db()->query("SELECT COUNT(DISTINCT user_id) FROM user_roles WHERE role = 'admin'")->fetchColumn();
    $isAdmin = db()->prepare("SELECT 1 FROM user_roles WHERE user_id = ? AND role = 'admin'");
    $isAdmin->execute([$userId]);
    if ($isAdmin->fetch() && $admins <= 1) {
        json_error('Debe quedar al menos un administrador');
    }
    if ($actor['id'] === $userId && $admins <= 1) {
        json_error('No puedes quitarte el rol de admin');
    }

    db()->prepare("DELETE FROM user_roles WHERE user_id = ? AND role = 'admin'")->execute([$userId]);
    json_response(['ok' => true, 'users' => list_admin_users()]);
}

function handle_toggle_driver(string $userId): never
{
    require_admin();
    $body = request_json();
    $grant = (bool) ($body['grant'] ?? false);

    $exists = db()->prepare('SELECT id FROM users WHERE id = ?');
    $exists->execute([$userId]);
    if (!$exists->fetch()) {
        json_error('Usuario no encontrado', 404);
    }

    if ($grant) {
        db()->prepare('INSERT IGNORE INTO user_roles (id, user_id, role) VALUES (?, ?, ?)')
            ->execute([uuid(), $userId, 'conductor']);
        json_response(['ok' => true, 'users' => list_admin_users()]);
    }

    db()->prepare("DELETE FROM user_roles WHERE user_id = ? AND role = 'conductor'")->execute([$userId]);
    json_response(['ok' => true, 'users' => list_admin_users()]);
}

function upcoming_trips(string $hoy, int $limit): array
{
    $stmt = db()->prepare(
        'SELECT t.id, t.origen, t.destino, t.fecha, t.hora, t.asientos, t.precio,
                t.conductor, t.placa, t.vehiculo, t.notas, t.status, t.created_at, t.driver_id,
                COALESCE(o.ocupados, 0) AS ocupados
         FROM trips t
         LEFT JOIN ' . ocupados_join_sql() . ' o ON o.trip_id = t.id
         WHERE t.fecha >= ? AND t.status IN (\'publicado\', \'lleno\', \'en_curso\')
         ORDER BY t.fecha, t.hora
         LIMIT ' . (int) $limit
    );
    $stmt->execute([$hoy]);
    return $stmt->fetchAll();
}

function list_admin_users(): array
{
    $rows = db()->query(
        'SELECT u.id, u.email, u.created_at, p.nombre, p.telefono, p.documento
         FROM users u
         LEFT JOIN profiles p ON p.id = u.id
         ORDER BY u.created_at DESC'
    )->fetchAll();

    $roleRows = db()->query('SELECT user_id, role FROM user_roles')->fetchAll();
    $rolesByUser = [];
    foreach ($roleRows as $role) {
        $rolesByUser[$role['user_id']][] = $role['role'];
    }

    return array_map(static function (array $row) use ($rolesByUser) {
        return [
            'id' => $row['id'],
            'email' => $row['email'],
            'nombre' => $row['nombre'],
            'telefono' => $row['telefono'],
            'documento' => $row['documento'],
            'createdAt' => $row['created_at'],
            'roles' => $rolesByUser[$row['id']] ?? ['pasajero'],
        ];
    }, $rows);
}

