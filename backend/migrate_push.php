<?php

declare(strict_types=1);

require __DIR__ . '/lib/http.php';
require __DIR__ . '/lib/db.php';

$pdo = db();

$pdo->exec(
    'CREATE TABLE IF NOT EXISTS push_subscriptions (
      id CHAR(36) NOT NULL PRIMARY KEY,
      user_id CHAR(36) NOT NULL,
      endpoint_hash CHAR(64) NOT NULL,
      endpoint TEXT NOT NULL,
      p256dh VARCHAR(255) NOT NULL,
      auth VARCHAR(128) NOT NULL,
      content_encoding VARCHAR(32) NOT NULL DEFAULT \'aesgcm\',
      user_agent VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_push_endpoint (endpoint_hash),
      KEY idx_push_user (user_id),
      CONSTRAINT fk_push_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB'
);
echo "push_subscriptions ok\n";

$pdo->exec(
    'CREATE TABLE IF NOT EXISTS push_departure_log (
      id CHAR(36) NOT NULL PRIMARY KEY,
      trip_id CHAR(36) NOT NULL,
      user_id CHAR(36) NOT NULL,
      sent_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_push_departure (trip_id, user_id),
      CONSTRAINT fk_push_log_trip FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE,
      CONSTRAINT fk_push_log_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB'
);
echo "push_departure_log ok\n";

$autoload = __DIR__ . '/vendor/autoload.php';
if (!is_file($autoload)) {
    echo "Ejecuta: cd backend && composer install\n";
    exit(0);
}

require $autoload;

use Minishlink\WebPush\VAPID;

$cfg = app_config();
if (($cfg['vapid_public'] ?? '') !== '' && ($cfg['vapid_private'] ?? '') !== '') {
    echo "VAPID ya configurado en config/env\n";
    exit(0);
}

try {
    $keys = VAPID::createVapidKeys();
} catch (Throwable $e) {
    echo 'No se pudieron generar claves VAPID: ' . $e->getMessage() . "\n";
    echo "Genera con: npx web-push generate-vapid-keys\n";
    echo "CRON_SECRET=" . bin2hex(random_bytes(16)) . "\n";
    exit(0);
}

echo "\nAñade a tu entorno (variables de Apache/PHP o backend/config.local.php):\n";
echo 'VAPID_PUBLIC_KEY=' . $keys['publicKey'] . "\n";
echo 'VAPID_PRIVATE_KEY=' . $keys['privateKey'] . "\n";
echo "VAPID_SUBJECT=mailto:tu-correo@ejemplo.com\n";
echo "CRON_SECRET=" . bin2hex(random_bytes(16)) . "\n";
