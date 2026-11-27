<?php

declare(strict_types=1);

require __DIR__ . '/lib/http.php';
require __DIR__ . '/lib/db.php';

$pdo = db();
$stmt = $pdo->prepare(
    'SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?'
);
$stmt->execute(['bookings', 'boarded_at']);
if ((int) $stmt->fetchColumn() === 0) {
    $pdo->exec('ALTER TABLE bookings ADD COLUMN boarded_at DATETIME NULL');
    echo "bookings.boarded_at ok\n";
} else {
    echo "bookings.boarded_at ya existía\n";
}
