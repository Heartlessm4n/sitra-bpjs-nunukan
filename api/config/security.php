<?php
// api/config/security.php
declare(strict_types=1);

require_once __DIR__ . '/database.php';

function startSecureSession(): void {
    if (session_status() === PHP_SESSION_NONE) {
        $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (isset($_SERVER['SERVER_PORT']) && (int)$_SERVER['SERVER_PORT'] === 443)
            || strtolower((string)($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https';

        session_set_cookie_params([
            'lifetime' => 0,
            'path'     => '/',
            'domain'   => '',
            'secure'   => $isHttps,
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        session_start();
    }
}

function getCsrfToken(): string {
    startSecureSession();
    if (empty($_SESSION['csrf']) || !is_string($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf'];
}

function verifyCsrfToken(?string $token): void {
    startSecureSession();
    $sessionToken = $_SESSION['csrf'] ?? '';
    if (!is_string($token) || $token === '' || !is_string($sessionToken) || !hash_equals($sessionToken, $token)) {
        http_response_code(403);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['error' => 'Permintaan tidak valid (CSRF token tidak sesuai)']);
        exit;
    }
}

function requireLogin(): array {
    startSecureSession();
    if (empty($_SESSION['user_id'])) {
        http_response_code(401);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['error' => 'Silakan login terlebih dahulu']);
        exit;
    }
    return [
        'id'   => (int)$_SESSION['user_id'],
        'nama' => (string)($_SESSION['nama'] ?? ''),
        'role' => (string)($_SESSION['role'] ?? 'viewer'),
    ];
}

function requireRole(array $roles): array {
    $user = requireLogin();
    if (!in_array($user['role'], $roles, true)) {
        http_response_code(403);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['error' => 'Akses ditolak: role tidak memiliki izin']);
        exit;
    }
    return $user;
}