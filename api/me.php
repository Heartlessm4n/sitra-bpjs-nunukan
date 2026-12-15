<?php
// api/me.php
declare(strict_types=1);

require_once __DIR__ . '/config/security.php';

header('Content-Type: application/json; charset=utf-8');
startSecureSession();

$csrf = getCsrfToken();

if (empty($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode([
        'error'      => 'Silakan login terlebih dahulu',
        'csrf_token' => $csrf,
    ]);
    exit;
}

echo json_encode([
    'csrf_token' => $csrf,
    'user'       => [
        'id'   => (int)$_SESSION['user_id'],
        'nama' => (string)($_SESSION['nama'] ?? ''),
        'role' => (string)($_SESSION['role'] ?? 'viewer'),
    ],
]);