<?php

declare(strict_types=1);

/** Web Push (VAPID): suscripciones y avisos de salida 30 min antes. */

const DEPARTURE_PUSH_LEAD_MINUTES = 30;

function push_autoload(): bool
{
    static $loaded = false;
    if ($loaded) {
        return class_exists(\Minishlink\WebPush\WebPush::class);
    }
    $autoload = dirname(__DIR__) . '/vendor/autoload.php';
    if (!is_file($autoload)) {
        return false;
    }
    require_once $autoload;
    $loaded = true;
    return class_exists(\Minishlink\WebPush\WebPush::class);
}

function push_is_configured(): bool
{
    $cfg = app_config();
    return ($cfg['vapid_public'] ?? '') !== '' && ($cfg['vapid_private'] ?? '') !== '';
}

function handle_push_config(): never
{
    json_response([
        'enabled' => push_is_configured() && push_autoload(),
        'publicKey' => push_is_configured() ? (string) app_config()['vapid_public'] : null,
    ]);
}

function require_push_user(): array
{
    $user = require_staff();
    $roles = $user['roles'] ?? user_roles($user['id']);
    if (!user_is_admin($user) && !in_array('conductor', $roles, true)) {
        json_error('Las alertas push son para conductores', 403);
    }
    return $user;
}

function handle_push_subscribe(): never
{
    $user = require_push_user();
    if (!push_is_configured()) {
        json_error('Push no configurado en el servidor', 503);
    }

    $body = request_json();
    $endpoint = trim((string) ($body['endpoint'] ?? ''));
    $keys = $body['keys'] ?? [];
    $p256dh = trim((string) ($keys['p256dh'] ?? ''));
    $auth = trim((string) ($keys['auth'] ?? ''));
    if ($endpoint === '' || $p256dh === '' || $auth === '') {
        json_error('Suscripción push inválida');
    }

    $hash = hash('sha256', $endpoint);
    $encoding = (string) ($body['contentEncoding'] ?? 'aesgcm');
    $ua = substr(trim((string) ($_SERVER['HTTP_USER_AGENT'] ?? '')), 0, 255);

    $pdo = db();
    $stmt = $pdo->prepare('SELECT id FROM push_subscriptions WHERE endpoint_hash = ? LIMIT 1');
    $stmt->execute([$hash]);
    $existing = $stmt->fetch();

    if ($existing) {
        $pdo->prepare(
            'UPDATE push_subscriptions SET user_id = ?, endpoint = ?, p256dh = ?, auth = ?, content_encoding = ?, user_agent = ? WHERE id = ?'
        )->execute([$user['id'], $endpoint, $p256dh, $auth, $encoding, $ua ?: null, $existing['id']]);
        json_response(['ok' => true, 'id' => $existing['id']]);
    }

    $id = uuid();
    $pdo->prepare(
        'INSERT INTO push_subscriptions (id, user_id, endpoint_hash, endpoint, p256dh, auth, content_encoding, user_agent)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    )->execute([$id, $user['id'], $hash, $endpoint, $p256dh, $auth, $encoding, $ua ?: null]);

    json_response(['ok' => true, 'id' => $id], 201);
}

function handle_push_unsubscribe(): never
{
    $user = require_push_user();
    $body = request_json();
    $endpoint = trim((string) ($body['endpoint'] ?? ''));
    if ($endpoint === '') {
        json_error('Falta endpoint');
    }
    $hash = hash('sha256', $endpoint);
    db()->prepare('DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint_hash = ?')
        ->execute([$user['id'], $hash]);
    json_response(['ok' => true]);
}

function handle_cron_departure_push(): never
{
    $secret = (string) (app_config()['cron_secret'] ?? '');
    $given = (string) ($_GET['secret'] ?? '');
    if ($secret === '' || !hash_equals($secret, $given)) {
        json_error('No autorizado', 403);
    }
    if (!push_is_configured() || !push_autoload()) {
        json_error('Push no disponible (VAPID o composer)', 503);
    }

    json_response(run_departure_push_cron());
}

function run_departure_push_cron(): array
{
    $tz = new DateTimeZone('America/Bogota');
    $now = new DateTimeImmutable('now', $tz);
    $lead = DEPARTURE_PUSH_LEAD_MINUTES;
    $departFrom = $now->modify('+' . ($lead - 2) . ' minutes')->format('Y-m-d H:i:s');
    $departUntil = $now->modify('+' . ($lead + 2) . ' minutes')->format('Y-m-d H:i:s');

    $sql = 'SELECT ' . trip_row_columns() . '
            FROM trips t
            WHERE t.status IN (\'publicado\', \'lleno\')
              AND TIMESTAMP(t.fecha, LEFT(t.hora, 5)) BETWEEN ? AND ?';
    $stmt = db()->prepare($sql);
    $stmt->execute([$departFrom, $departUntil]);
    $trips = $stmt->fetchAll();

    $sent = 0;
    $skipped = 0;
    $errors = 0;

    foreach ($trips as $row) {
        $trip = format_trip($row);
        $driverIds = trip_driver_user_ids($row);
        if ($driverIds === []) {
            ++$skipped;
            continue;
        }
        $boarded = count_boarded_passengers((string) $row['id']);
        $payload = departure_push_notification_payload($trip, $boarded);

        foreach ($driverIds as $userId) {
            if (departure_push_already_sent((string) $row['id'], $userId)) {
                ++$skipped;
                continue;
            }
            $result = push_send_to_user($userId, $payload);
            if ($result['ok'] > 0) {
                mark_departure_push_sent((string) $row['id'], $userId);
                $sent += $result['ok'];
            }
            if ($result['failed'] > 0) {
                $errors += $result['failed'];
            }
        }
    }

    return [
        'checked' => count($trips),
        'sent' => $sent,
        'skipped' => $skipped,
        'errors' => $errors,
        'at' => $now->format('Y-m-d H:i:s'),
    ];
}

function trip_driver_user_ids(array $tripRow): array
{
    $ids = [];
    if (!empty($tripRow['driver_id'])) {
        $ids[] = (string) $tripRow['driver_id'];
    }
    $placa = normalize_placa((string) ($tripRow['placa'] ?? ''));
    if ($placa !== '') {
        $stmt = db()->prepare('SELECT user_id FROM fleet WHERE placa = ? AND user_id IS NOT NULL LIMIT 1');
        $stmt->execute([$placa]);
        $uid = $stmt->fetchColumn();
        if ($uid) {
            $ids[] = (string) $uid;
        }
    }
    return array_values(array_unique($ids));
}

function count_boarded_passengers(string $tripId): int
{
    $stmt = db()->prepare(
        "SELECT COUNT(*) FROM bookings WHERE trip_id = ? AND status IN ('confirmada', 'pagada') AND boarded_at IS NOT NULL"
    );
    $stmt->execute([$tripId]);
    return (int) $stmt->fetchColumn();
}

function departure_push_notification_payload(array $trip, int $boarded): array
{
    $hora = substr((string) $trip['hora'], 0, 5);
    $route = $trip['origen'] . ' → ' . $trip['destino'];
    $body = sprintf(
        '%s. Sales a las %s · faltan %d min · %d a bordo',
        $route,
        $hora,
        DEPARTURE_PUSH_LEAD_MINUTES,
        $boarded
    );

    return [
        'title' => 'Salida en ' . DEPARTURE_PUSH_LEAD_MINUTES . ' min · RutasCo',
        'body' => $body,
        'url' => '/conductor',
        'tag' => 'departure-' . $trip['id'],
    ];
}

function departure_push_already_sent(string $tripId, string $userId): bool
{
    $stmt = db()->prepare('SELECT 1 FROM push_departure_log WHERE trip_id = ? AND user_id = ? LIMIT 1');
    $stmt->execute([$tripId, $userId]);
    return (bool) $stmt->fetch();
}

function mark_departure_push_sent(string $tripId, string $userId): void
{
    db()->prepare('INSERT IGNORE INTO push_departure_log (id, trip_id, user_id) VALUES (?, ?, ?)')
        ->execute([uuid(), $tripId, $userId]);
}

function push_send_to_user(string $userId, array $payload): array
{
    $stmt = db()->prepare('SELECT endpoint, p256dh, auth, content_encoding FROM push_subscriptions WHERE user_id = ?');
    $stmt->execute([$userId]);
    $rows = $stmt->fetchAll();
    if ($rows === []) {
        return ['ok' => 0, 'failed' => 0];
    }

    $cfg = app_config();
    $webPush = new \Minishlink\WebPush\WebPush([
        'VAPID' => [
            'subject' => (string) $cfg['vapid_subject'],
            'publicKey' => (string) $cfg['vapid_public'],
            'privateKey' => (string) $cfg['vapid_private'],
        ],
    ]);

    $json = json_encode([
        'title' => $payload['title'],
        'body' => $payload['body'],
        'url' => $payload['url'] ?? '/conductor',
        'tag' => $payload['tag'] ?? 'rutasco',
    ], JSON_UNESCAPED_UNICODE);

    $ok = 0;
    $failed = 0;

    foreach ($rows as $row) {
        $subscription = \Minishlink\WebPush\Subscription::create([
            'endpoint' => $row['endpoint'],
            'keys' => [
                'p256dh' => $row['p256dh'],
                'auth' => $row['auth'],
            ],
            'contentEncoding' => $row['content_encoding'] ?: 'aesgcm',
        ]);
        $report = $webPush->sendOneNotification($subscription, $json);
        if ($report->isSuccess()) {
            ++$ok;
            continue;
        }
        ++$failed;
        if ($report->isSubscriptionExpired()) {
            $hash = hash('sha256', (string) $row['endpoint']);
            db()->prepare('DELETE FROM push_subscriptions WHERE endpoint_hash = ?')->execute([$hash]);
        }
    }

    return ['ok' => $ok, 'failed' => $failed];
}
