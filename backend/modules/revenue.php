<?php

declare(strict_types=1);

/** Ingresos por período (hoy, semana, mes, últimos 7 días). */

function revenue_bucket(PDO $pdo, string $from, string $to): array
{
    $stmt = $pdo->prepare(
        "SELECT COALESCE(SUM(b.asientos * t.precio), 0) AS ingresos,
                COUNT(b.id) AS reservas,
                COALESCE(SUM(b.asientos), 0) AS asientos
         FROM bookings b
         INNER JOIN trips t ON t.id = b.trip_id
         WHERE b.status IN ('confirmada', 'pagada')
           AND DATE(b.created_at) BETWEEN ? AND ?"
    );
    $stmt->execute([$from, $to]);
    $row = $stmt->fetch() ?: ['ingresos' => 0, 'reservas' => 0, 'asientos' => 0];
    return [
        'ingresos' => (int) $row['ingresos'],
        'reservas' => (int) $row['reservas'],
        'asientos' => (int) $row['asientos'],
        'desde' => $from,
        'hasta' => $to,
    ];
}

function revenue_periods(PDO $pdo, string $hoy): array
{
    $today = new DateTimeImmutable($hoy);
    $dow = (int) $today->format('N');
    $weekStart = $today->modify('-' . ($dow - 1) . ' days');
    $monthStart = $today->modify('first day of this month');
    $yesterday = $today->modify('-1 day');
    $prevWeekStart = $weekStart->modify('-7 days');
    $prevWeekEnd = $weekStart->modify('-1 day');
    $dayOfMonth = (int) $today->format('j');
    $prevMonthStart = $monthStart->modify('-1 month');
    $prevMonthSame = $prevMonthStart->modify('+' . max(0, $dayOfMonth - 1) . ' days');
    $prevMonthLast = $monthStart->modify('-1 day');
    if ($prevMonthSame > $prevMonthLast) {
        $prevMonthSame = $prevMonthLast;
    }

    $chartFrom = $today->modify('-13 days')->format('Y-m-d');
    $stmt = $pdo->prepare(
        "SELECT DATE(b.created_at) AS fecha,
                COALESCE(SUM(b.asientos * t.precio), 0) AS ingresos,
                COUNT(b.id) AS reservas,
                COALESCE(SUM(b.asientos), 0) AS asientos
         FROM bookings b
         INNER JOIN trips t ON t.id = b.trip_id
         WHERE b.status IN ('confirmada', 'pagada')
           AND DATE(b.created_at) BETWEEN ? AND ?
         GROUP BY DATE(b.created_at)
         ORDER BY fecha"
    );
    $stmt->execute([$chartFrom, $hoy]);
    $byDate = [];
    foreach ($stmt->fetchAll() as $row) {
        $byDate[$row['fecha']] = [
            'fecha' => $row['fecha'],
            'ingresos' => (int) $row['ingresos'],
            'reservas' => (int) $row['reservas'],
            'asientos' => (int) $row['asientos'],
        ];
    }
    $daily = [];
    for ($d = new DateTimeImmutable($chartFrom); $d <= $today; $d = $d->modify('+1 day')) {
        $key = $d->format('Y-m-d');
        $daily[] = $byDate[$key] ?? ['fecha' => $key, 'ingresos' => 0, 'reservas' => 0, 'asientos' => 0];
    }

    $attachPrev = static function (array $current, array $previous): array {
        $current['previous'] = $previous['ingresos'];
        return $current;
    };

    return [
        'today' => $attachPrev(revenue_bucket($pdo, $hoy, $hoy), revenue_bucket($pdo, $yesterday->format('Y-m-d'), $yesterday->format('Y-m-d'))),
        'week' => $attachPrev(
            revenue_bucket($pdo, $weekStart->format('Y-m-d'), $hoy),
            revenue_bucket($pdo, $prevWeekStart->format('Y-m-d'), $prevWeekEnd->format('Y-m-d'))
        ),
        'month' => $attachPrev(
            revenue_bucket($pdo, $monthStart->format('Y-m-d'), $hoy),
            revenue_bucket($pdo, $prevMonthStart->format('Y-m-d'), $prevMonthSame->format('Y-m-d'))
        ),
        'daily' => $daily,
    ];
}

