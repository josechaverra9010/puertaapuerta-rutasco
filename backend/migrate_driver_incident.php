<?php

declare(strict_types=1);

require __DIR__ . '/lib/http.php';
require __DIR__ . '/lib/db.php';

$pdo = db();
$stmt = $pdo->prepare(
    'SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?'
);

$columns = [
    'driver_incident_reason' => 'VARCHAR(32) NULL',
    'driver_incident_note' => 'VARCHAR(500) NULL',
    'driver_incident_at' => 'DATETIME NULL',
    'driver_incident_by' => 'CHAR(36) NULL',
];

foreach ($columns as $name => $definition) {
    $stmt->execute(['trips', $name]);
    if ((int) $stmt->fetchColumn() === 0) {
        $pdo->exec("ALTER TABLE trips ADD COLUMN {$name} {$definition}");
        echo "trips.{$name} ok\n";
    } else {
        echo "trips.{$name} ya existía\n";
    }
}
