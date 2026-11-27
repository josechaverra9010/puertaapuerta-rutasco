<?php

declare(strict_types=1);

/** Manifiesto de pasajeros de un viaje. */

function handle_trip_manifest(string $id): never
{
    require_trip_access($id);
    $trip = format_trip(fetch_trip($id));
    $stmt = db()->prepare(
        booking_select_sql() . " WHERE b.trip_id = ? AND b.status IN ('confirmada', 'pagada', 'no_show')
         ORDER BY CASE WHEN b.status = 'no_show' THEN 2 WHEN b.boarded_at IS NOT NULL THEN 1 ELSE 0 END, b.pasajero, b.created_at"
    );
    $stmt->execute([$id]);
    $passengers = array_map('format_booking', $stmt->fetchAll());
    $activos = array_values(array_filter(
        $passengers,
        static fn(array $p) => in_array($p['status'] ?? 'confirmada', ['confirmada', 'pagada'], true)
    ));
    $precio = (int) $trip['precio'];
    $asientos = array_sum(array_map(static fn(array $b) => (int) $b['asientos'], $activos));
    $porCobrar = 0;
    $yaPagado = 0;
    $asientosPorCobrar = 0;
    $asientosPagados = 0;
    $pasajerosPorCobrar = 0;
    $pasajerosPagados = 0;
    foreach ($activos as $b) {
        $monto = (int) $b['asientos'] * $precio;
        if (($b['status'] ?? 'confirmada') === 'pagada') {
            $yaPagado += $monto;
            $asientosPagados += (int) $b['asientos'];
            ++$pasajerosPagados;
        } else {
            $porCobrar += $monto;
            $asientosPorCobrar += (int) $b['asientos'];
            ++$pasajerosPorCobrar;
        }
    }
    $total = $porCobrar + $yaPagado;
    $pay = payment_breakdown_from_bookings($trip, $activos);

    json_response([
        'trip' => $trip,
        'passengers' => $passengers,
        'summary' => [
            'pasajeros' => count($activos),
            'asientos' => $asientos,
            'cupos' => (int) $trip['asientos'],
            'disponibles' => max(0, (int) $trip['asientos'] - $asientos),
            'total' => $total,
            'porCobrar' => $porCobrar,
            'yaPagado' => $yaPagado,
            'asientosPorCobrar' => $asientosPorCobrar,
            'asientosPagados' => $asientosPagados,
            'pasajerosPorCobrar' => $pasajerosPorCobrar,
            'pasajerosPagados' => $pasajerosPagados,
            'esperado' => (int) $pay['esperado'],
            'anticipado' => (int) $pay['anticipado'],
            'efectivoCobrado' => (int) $pay['efectivoCobrado'],
            'efectivoPendiente' => (int) $pay['efectivoPendiente'],
            'recaudoReal' => (int) $pay['recaudoReal'],
            'faltante' => (int) $pay['faltante'],
        ],
    ]);
}

