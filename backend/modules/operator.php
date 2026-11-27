<?php

declare(strict_types=1);

/** Teléfono de central / operador para conductores (config o perfil admin). */

function operator_contact(): array
{
    $cfg = app_config();
    $configured = trim((string) ($cfg['operator_phone'] ?? ''));
    if ($configured !== '') {
        return format_operator_contact($configured, 'Central RutasCo');
    }

    $stmt = db()->query(
        "SELECT p.nombre, p.telefono
         FROM user_roles r
         INNER JOIN profiles p ON p.id = r.user_id
         WHERE r.role = 'admin'
           AND p.telefono IS NOT NULL
           AND TRIM(p.telefono) <> ''
         ORDER BY r.created_at ASC
         LIMIT 1"
    );
    $row = $stmt->fetch();
    if ($row) {
        $nombre = trim((string) ($row['nombre'] ?? ''));
        return format_operator_contact((string) $row['telefono'], $nombre !== '' ? $nombre : 'Operador');
    }

    return ['telefono' => null, 'nombre' => null, 'display' => null];
}

function format_operator_contact(string $telefono, string $nombre): array
{
    $digits = preg_replace('/\D+/', '', $telefono) ?? '';
    if (strlen($digits) < 7) {
        return ['telefono' => null, 'nombre' => $nombre, 'display' => null];
    }

    return [
        'telefono' => $telefono,
        'nombre' => $nombre,
        'display' => $telefono,
    ];
}
