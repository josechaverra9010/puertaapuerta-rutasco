<?php

declare(strict_types=1);

require __DIR__ . '/lib/http.php';
require __DIR__ . '/lib/db.php';
require __DIR__ . '/lib/auth.php';
require __DIR__ . '/modules/accounts.php';
require __DIR__ . '/modules/fleet.php';
require __DIR__ . '/modules/trips.php';
require __DIR__ . '/modules/bookings.php';
require __DIR__ . '/modules/payment_breakdown.php';
require __DIR__ . '/modules/manifest.php';
require __DIR__ . '/modules/revenue.php';
require __DIR__ . '/modules/alerts.php';
require __DIR__ . '/modules/admin.php';
require __DIR__ . '/modules/driver.php';
require __DIR__ . '/modules/push.php';
require __DIR__ . '/modules/operator.php';

send_cors();

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$path = request_path();

try {
    dispatch($method, $path);
} catch (PDOException $e) {
    json_error('Error de base de datos', 500);
} catch (Throwable $e) {
    json_error($e->getMessage() ?: 'Error interno', 500);
}

function dispatch(string $method, string $path): never
{
    if ($method === 'POST' && $path === '/auth/register') {
        handle_register();
    }
    if ($method === 'POST' && $path === '/auth/login') {
        handle_login();
    }
    if ($method === 'POST' && $path === '/auth/logout') {
        handle_logout();
    }
    if ($method === 'GET' && $path === '/auth/me') {
        handle_me();
    }
    if ($method === 'GET' && $path === '/profile') {
        handle_get_profile();
    }
    if ($method === 'PUT' && $path === '/profile') {
        handle_update_profile();
    }
    if ($method === 'POST' && $path === '/profile/avatar') {
        handle_avatar();
    }
    if ($method === 'GET' && $path === '/trips') {
        handle_list_trips();
    }
    if ($method === 'POST' && $path === '/trips') {
        handle_create_trip();
    }
    if ($method === 'PATCH' && preg_match('#^/trips/([0-9a-f-]{36})/status$#i', $path, $m)) {
        handle_trip_status($m[1]);
    }
    if ($method === 'POST' && preg_match('#^/trips/([0-9a-f-]{36})/incident$#i', $path, $m)) {
        handle_driver_incident($m[1]);
    }
    if ($method === 'GET' && preg_match('#^/trips/([0-9a-f-]{36})/manifest$#i', $path, $m)) {
        handle_trip_manifest($m[1]);
    }
    if ($method === 'PATCH' && preg_match('#^/trips/([0-9a-f-]{36})$#i', $path, $m)) {
        handle_update_trip($m[1]);
    }
    if ($method === 'DELETE' && preg_match('#^/trips/([0-9a-f-]{36})$#i', $path, $m)) {
        handle_delete_trip($m[1]);
    }
    if ($method === 'GET' && $path === '/bookings') {
        handle_list_bookings();
    }
    if ($method === 'POST' && $path === '/bookings') {
        handle_create_booking();
    }
    if ($method === 'PATCH' && preg_match('#^/bookings/([0-9a-f-]{36})/status$#i', $path, $m)) {
        handle_booking_status($m[1]);
    }
    if ($method === 'PATCH' && preg_match('#^/bookings/([0-9a-f-]{36})/rollcall$#i', $path, $m)) {
        handle_booking_rollcall($m[1]);
    }
    if ($method === 'DELETE' && preg_match('#^/bookings/([0-9a-f-]{36})$#i', $path, $m)) {
        handle_delete_booking($m[1]);
    }
    if ($method === 'GET' && $path === '/admin/overview') {
        handle_admin_overview();
    }
    if ($method === 'GET' && $path === '/admin/users') {
        handle_admin_users();
    }
    if ($method === 'POST' && preg_match('#^/admin/users/([0-9a-f-]{36})/admin$#i', $path, $m)) {
        handle_toggle_admin($m[1]);
    }
    if ($method === 'POST' && preg_match('#^/admin/users/([0-9a-f-]{36})/driver$#i', $path, $m)) {
        handle_toggle_driver($m[1]);
    }
    if ($method === 'GET' && $path === '/driver/board') {
        handle_driver_board();
    }
    if ($method === 'GET' && $path === '/push/config') {
        handle_push_config();
    }
    if ($method === 'POST' && $path === '/push/subscribe') {
        handle_push_subscribe();
    }
    if ($method === 'DELETE' && $path === '/push/subscribe') {
        handle_push_unsubscribe();
    }
    if ($method === 'GET' && $path === '/cron/departure-push') {
        handle_cron_departure_push();
    }
    if ($method === 'GET' && $path === '/fleet') {
        handle_list_fleet();
    }
    if ($method === 'POST' && $path === '/fleet') {
        handle_create_fleet();
    }
    if ($method === 'PATCH' && preg_match('#^/fleet/([0-9a-f-]{36})$#i', $path, $m)) {
        handle_update_fleet($m[1]);
    }
    if ($method === 'DELETE' && preg_match('#^/fleet/([0-9a-f-]{36})$#i', $path, $m)) {
        handle_delete_fleet($m[1]);
    }

    json_error('Ruta no encontrada', 404);
}
