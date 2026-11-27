<?php

declare(strict_types=1);

require __DIR__ . '/lib/http.php';
require __DIR__ . '/lib/db.php';

$pdo = db();

$pdo->exec("ALTER TABLE user_roles MODIFY role ENUM('admin', 'pasajero', 'conductor') NOT NULL");
echo "roles enum ok\n";

function column_exists(PDO $pdo, string $table, string $column): bool
{
    $stmt = $pdo->prepare(
        'SELECT COUNT(*) FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?'
    );
    $stmt->execute([$table, $column]);
    return (int) $stmt->fetchColumn() > 0;
}

if (!column_exists($pdo, 'fleet', 'user_id')) {
    $pdo->exec('ALTER TABLE fleet ADD COLUMN user_id CHAR(36) NULL');
    try {
        $pdo->exec(
            'ALTER TABLE fleet ADD CONSTRAINT fk_fleet_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL'
        );
    } catch (PDOException $e) {
        echo "fk fleet.user_id: " . $e->getMessage() . "\n";
    }
    echo "fleet.user_id ok\n";
}

if (!column_exists($pdo, 'trips', 'driver_id')) {
    $pdo->exec('ALTER TABLE trips ADD COLUMN driver_id CHAR(36) NULL');
    try {
        $pdo->exec(
            'ALTER TABLE trips ADD CONSTRAINT fk_trips_driver FOREIGN KEY (driver_id) REFERENCES users(id) ON DELETE SET NULL'
        );
    } catch (PDOException $e) {
        echo "fk trips.driver_id: " . $e->getMessage() . "\n";
    }
    echo "trips.driver_id ok\n";
}

$driverId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
$email = 'conductor@rutasco.test';
$exists = $pdo->prepare('SELECT id FROM users WHERE email = ?');
$exists->execute([$email]);
$found = $exists->fetchColumn();
if (!$found) {
    $pdo->prepare('INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)')
        ->execute([$driverId, $email, password_hash('driver123', PASSWORD_DEFAULT)]);
    $pdo->prepare('INSERT INTO profiles (id, nombre, telefono) VALUES (?, ?, ?)')
        ->execute([$driverId, 'Carlos Ramírez', '3001112233']);
    $pdo->prepare('INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, ?), (?, ?, ?)')
        ->execute([uuid(), $driverId, 'conductor', uuid(), $driverId, 'pasajero']);
    echo "usuario conductor creado\n";
} else {
    $driverId = (string) $found;
    $pdo->prepare('INSERT IGNORE INTO user_roles (id, user_id, role) VALUES (?, ?, ?)')
        ->execute([uuid(), $driverId, 'conductor']);
    echo "usuario conductor ya existía\n";
}

$pdo->prepare('UPDATE fleet SET user_id = ? WHERE placa = ? AND (user_id IS NULL OR user_id = ?)')
    ->execute([$driverId, 'ABC123', $driverId]);

$pdo->prepare(
    'UPDATE trips SET driver_id = ?
     WHERE driver_id IS NULL AND (placa = ? OR LOWER(TRIM(conductor)) = ?)'
)->execute([$driverId, 'ABC123', 'carlos ramírez']);

echo "listo driver_id={$driverId}\n";
