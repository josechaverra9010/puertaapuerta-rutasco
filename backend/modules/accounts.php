<?php

declare(strict_types=1);

/** Registro, sesión y perfil. */

function handle_register(): never
{
    $body = request_json();
    $nombre = trim((string) ($body['nombre'] ?? ''));
    $email = strtolower(trim((string) ($body['email'] ?? '')));
    $password = (string) ($body['password'] ?? '');

    if (strlen($nombre) < 2 || strlen($nombre) > 80) {
        json_error('Nombre muy corto');
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 255) {
        json_error('Email inválido');
    }
    if (strlen($password) < 6 || strlen($password) > 72) {
        json_error('La contraseña debe tener entre 6 y 72 caracteres');
    }

    $exists = db()->prepare('SELECT id FROM users WHERE email = ?');
    $exists->execute([$email]);
    if ($exists->fetch()) {
        json_error('Ese email ya está registrado', 409);
    }

    $userId = uuid();
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $pdo->prepare('INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)')
            ->execute([$userId, $email, password_hash($password, PASSWORD_DEFAULT)]);
        $pdo->prepare('INSERT INTO profiles (id, nombre) VALUES (?, ?)')->execute([$userId, $nombre]);
        assign_signup_roles($userId);
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }

    $token = create_session($userId);
    json_response(auth_payload($userId, $email, $token), 201);
}

function handle_login(): never
{
    $body = request_json();
    $email = strtolower(trim((string) ($body['email'] ?? '')));
    $password = (string) ($body['password'] ?? '');

    $stmt = db()->prepare('SELECT id, email, password_hash FROM users WHERE email = ?');
    $stmt->execute([$email]);
    $user = $stmt->fetch();
    if (!$user || !password_verify($password, $user['password_hash'])) {
        json_error('Email o contraseña incorrectos', 401);
    }

    $token = create_session($user['id']);
    json_response(auth_payload($user['id'], $user['email'], $token));
}

function handle_logout(): never
{
    $token = bearer_token();
    if ($token) {
        db()->prepare('DELETE FROM sessions WHERE token_hash = ?')->execute([hash_token($token)]);
    }
    json_response(['ok' => true]);
}

function handle_me(): never
{
    $user = require_user();
    json_response([
        'user' => ['id' => $user['id'], 'email' => $user['email']],
        'profile' => format_profile(get_profile($user['id'])),
        'roles' => user_roles($user['id']),
    ]);
}

function handle_get_profile(): never
{
    $user = require_user();
    json_response(['profile' => format_profile(get_profile($user['id']))]);
}

function handle_update_profile(): never
{
    $user = require_user();
    $body = request_json();
    $nombre = trim((string) ($body['nombre'] ?? ''));
    $telefono = trim((string) ($body['telefono'] ?? ''));
    $documento = trim((string) ($body['documento'] ?? ''));

    if (strlen($nombre) < 2 || strlen($nombre) > 80) {
        json_error('Nombre muy corto');
    }
    if (strlen($telefono) < 7 || strlen($telefono) > 20) {
        json_error('Teléfono inválido');
    }
    if (strlen($documento) < 5 || strlen($documento) > 20) {
        json_error('Documento inválido');
    }

    db()->prepare(
        'INSERT INTO profiles (id, nombre, telefono, documento)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE nombre = VALUES(nombre), telefono = VALUES(telefono), documento = VALUES(documento)'
    )->execute([$user['id'], $nombre, $telefono, $documento]);

    json_response(['profile' => format_profile(get_profile($user['id']))]);
}

function handle_avatar(): never
{
    $user = require_user();
    if (!isset($_FILES['file']) || !is_uploaded_file($_FILES['file']['tmp_name'])) {
        json_error('Selecciona una imagen');
    }

    $file = $_FILES['file'];
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        json_error('No se pudo subir la imagen');
    }
    if ($file['size'] > 3 * 1024 * 1024) {
        json_error('La imagen debe pesar menos de 3 MB');
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $finfo->file($file['tmp_name']);
    $map = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'image/gif' => 'gif',
    ];
    if (!isset($map[$mime])) {
        json_error('Selecciona una imagen');
    }

    $uploads = dirname(__DIR__) . '/uploads';
    $dir = $uploads . '/avatars/' . $user['id'];
    if (!is_dir($dir) && !mkdir($dir, 0775, true) && !is_dir($dir)) {
        json_error('No se pudo guardar la imagen', 500);
    }

    $relative = 'avatars/' . $user['id'] . '/avatar-' . time() . '.' . $map[$mime];
    $dest = $uploads . '/' . $relative;
    if (!move_uploaded_file($file['tmp_name'], $dest)) {
        json_error('No se pudo guardar la imagen', 500);
    }

    $current = get_profile($user['id']);
    if (!empty($current['avatar_url'])) {
        $old = $uploads . '/' . ltrim((string) $current['avatar_url'], '/');
        if (is_file($old)) {
            @unlink($old);
        }
    }

    db()->prepare(
        'INSERT INTO profiles (id, avatar_url) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE avatar_url = VALUES(avatar_url)'
    )->execute([$user['id'], $relative]);

    json_response(['profile' => format_profile(get_profile($user['id']))]);
}

function auth_payload(string $userId, string $email, string $token): array
{
    return [
        'access_token' => $token,
        'user' => ['id' => $userId, 'email' => $email],
        'profile' => format_profile(get_profile($userId)),
        'roles' => user_roles($userId),
    ];
}

function format_profile(array $profile): array
{
    $path = $profile['avatar_url'] ?? null;
    return [
        'id' => $profile['id'],
        'nombre' => $profile['nombre'],
        'telefono' => $profile['telefono'],
        'documento' => $profile['documento'],
        'avatar_url' => $path,
        'avatar_public_url' => public_avatar_url($path ? (string) $path : null),
    ];
}

