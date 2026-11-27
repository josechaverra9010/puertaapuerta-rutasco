<?php

declare(strict_types=1);

/** CLI: php cron_departure_push.php <CRON_SECRET> */

require __DIR__ . '/lib/http.php';
require __DIR__ . '/lib/db.php';
require __DIR__ . '/lib/auth.php';
require __DIR__ . '/modules/fleet.php';
require __DIR__ . '/modules/trips.php';
require __DIR__ . '/modules/push.php';

$secret = $argv[1] ?? '';
$expected = (string) (app_config()['cron_secret'] ?? '');
if ($secret === '' || $expected === '' || !hash_equals($expected, $secret)) {
    fwrite(STDERR, "Uso: php cron_departure_push.php <CRON_SECRET>\n");
    exit(1);
}

if (!push_is_configured() || !push_autoload()) {
    fwrite(STDERR, "Push no configurado (VAPID + composer install)\n");
    exit(1);
}

$result = run_departure_push_cron();
echo json_encode($result, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n";
