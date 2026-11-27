<?php

declare(strict_types=1);

/** Recaudo esperado vs real: anticipado (pagada) y efectivo en punto. */

function payment_breakdown_from_bookings(array $trip, array $bookings): array
{
    $precio = (int) $trip['precio'];
    $tripStatus = (string) ($trip['status'] ?? 'publicado');
    $finalizado = $tripStatus === 'finalizado';

    $esperado = 0;
    $anticipado = 0;
    $efectivoEsperado = 0;
    $efectivoCobrado = 0;
    $asientos = 0;
    $asientosAnticipados = 0;
    $asientosEfectivoCobrado = 0;
    $asientosEfectivoPendiente = 0;

    foreach ($bookings as $b) {
        $status = (string) ($b['status'] ?? 'confirmada');
        if (!in_array($status, ['confirmada', 'pagada'], true)) {
            continue;
        }
        $n = (int) $b['asientos'];
        $monto = $n * $precio;
        $asientos += $n;
        $esperado += $monto;

        if ($status === 'pagada') {
            $anticipado += $monto;
            $asientosAnticipados += $n;
            continue;
        }

        $efectivoEsperado += $monto;
        $boarded = !empty($b['boarded_at'] ?? $b['boardedAt'] ?? null);
        if ($finalizado && $boarded) {
            $efectivoCobrado += $monto;
            $asientosEfectivoCobrado += $n;
        } else {
            $asientosEfectivoPendiente += $n;
        }
    }

    $efectivoPendiente = $finalizado ? max(0, $efectivoEsperado - $efectivoCobrado) : $efectivoEsperado;
    $recaudoReal = $anticipado + ($finalizado ? $efectivoCobrado : 0);
    $faltante = max(0, $esperado - $recaudoReal - ($finalizado ? 0 : $efectivoPendiente));

    return [
        'esperado' => $esperado,
        'anticipado' => $anticipado,
        'efectivoEsperado' => $efectivoEsperado,
        'efectivoCobrado' => $efectivoCobrado,
        'efectivoPendiente' => $efectivoPendiente,
        'recaudoReal' => $recaudoReal,
        'faltante' => $faltante,
        'asientos' => $asientos,
        'asientosAnticipados' => $asientosAnticipados,
        'asientosEfectivoCobrado' => $asientosEfectivoCobrado,
        'asientosEfectivoPendiente' => $asientosEfectivoPendiente,
    ];
}

function trips_payment_breakdown_map(array $tripIds): array
{
    $tripIds = array_values(array_unique(array_filter($tripIds)));
    if ($tripIds === []) {
        return [];
    }
    $placeholders = implode(',', array_fill(0, count($tripIds), '?'));
    $sql = "SELECT b.trip_id, b.status, b.asientos, b.boarded_at,
                   t.precio, t.status AS trip_status
            FROM bookings b
            INNER JOIN trips t ON t.id = b.trip_id
            WHERE b.trip_id IN ($placeholders) AND b.status IN ('confirmada', 'pagada')";
    $stmt = db()->prepare($sql);
    $stmt->execute($tripIds);
    $byTrip = [];
    foreach ($stmt->fetchAll() as $row) {
        $id = (string) $row['trip_id'];
        $byTrip[$id][] = $row;
    }
    $out = [];
    foreach ($tripIds as $id) {
        $rows = $byTrip[$id] ?? [];
        if ($rows === []) {
            $out[$id] = payment_breakdown_from_bookings(['precio' => 0, 'status' => 'finalizado'], []);
            continue;
        }
        $trip = [
            'precio' => (int) $rows[0]['precio'],
            'status' => (string) $rows[0]['trip_status'],
        ];
        $out[$id] = payment_breakdown_from_bookings($trip, $rows);
    }

    return $out;
}

function sum_payment_breakdowns(array $breakdowns): array
{
    $keys = ['esperado', 'anticipado', 'efectivoCobrado', 'efectivoPendiente', 'recaudoReal', 'faltante', 'asientos'];
    $totals = array_fill_keys($keys, 0);
    foreach ($breakdowns as $b) {
        foreach ($keys as $k) {
            $totals[$k] += (int) ($b[$k] ?? 0);
        }
    }

    return $totals;
}
