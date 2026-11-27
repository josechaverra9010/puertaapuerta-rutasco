<?php

declare(strict_types=1);

function hash_token(string $token): string
{
    return hash('sha256', $token);
}

function create_session(string $userId): string
{
    $token = bin2hex(random_bytes(32));
    $days = (int) (app_config()['token_ttl_days'] ?? 30);
    $expires = (new DateTimeImmutable('+' . $days . ' days'))->format('Y-m-d H:i:s');

    $stmt = db()->prepare(
        'INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)'
    );
    $stmt->execute([uuid(), $userId, hash_token($token), $expires]);

    return $token;
}

function current_user(): ?array
{
    $token = bearer_token();
    if (!$token) {
        return null;
    }

    $stmt = db()->prepare(
        'SELECT u.id, u.email
         FROM sessions s
         INNER JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.expires_at > NOW()
         LIMIT 1'
    );
    $stmt->execute([hash_token($token)]);
    $user = $stmt->fetch();
    return $user ?: null;
}

function require_user(): array
{
    $user = current_user();
    if (!$user) {
        json_error('No autorizado', 401);
    }
    return $user;
}

function user_roles(string $userId): array
{
    $stmt = db()->prepare('SELECT role FROM user_roles WHERE user_id = ?');
    $stmt->execute([$userId]);
    return array_map(static fn(array $row) => $row['role'], $stmt->fetchAll());
}

function require_admin(): array
{
    $user = require_user();
    if (!in_array('admin', user_roles($user['id']), true)) {
        json_error('Acceso restringido a administradores', 403);
    }
    return $user;
}

function require_staff(): array
{
    $user = require_user();
    $roles = user_roles($user['id']);
    if (!in_array('admin', $roles, true) && !in_array('conductor', $roles, true)) {
        json_error('Acceso restringido al personal de RutasCo', 403);
    }
    $user['roles'] = $roles;
    return $user;
}

function user_is_admin(array $user): bool
{
    $roles = $user['roles'] ?? user_roles($user['id']);
    return in_array('admin', $roles, true);
}

function get_profile(string $userId): array
{
    $stmt = db()->prepare('SELECT id, nombre, telefono, documento, avatar_url FROM profiles WHERE id = ?');
    $stmt->execute([$userId]);
    $profile = $stmt->fetch();
    return $profile ?: [
        'id' => $userId,
        'nombre' => null,
        'telefono' => null,
        'documento' => null,
        'avatar_url' => null,
    ];
}

function assign_signup_roles(string $userId): void
{
    $pdo = db();
    $adminCount = (int) $pdo->query("SELECT COUNT(*) FROM user_roles WHERE role = 'admin'")->fetchColumn();
    $insert = $pdo->prepare('INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, ?)');
    if ($adminCount === 0) {
        $insert->execute([uuid(), $userId, 'admin']);
    }
    $insert->execute([uuid(), $userId, 'pasajero']);
}

function public_avatar_url(?string $path): ?string
{
    if (!$path) {
        return null;
    }
    if (str_starts_with($path, 'http://') || str_starts_with($path, 'https://')) {
        return $path;
    }
    $scriptDir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '')), '/');
    $base = ($scriptDir === '/' ? '' : $scriptDir);
    return $base . '/uploads/' . ltrim($path, '/');
}
