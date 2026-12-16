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

try {
    $pdo = getDbConnection();
    $stmt = $pdo->prepare(
        'SELECT id, nama, email, role, no_jkn, no_hp, instansi, kecamatan, profile_completed
         FROM users
         WHERE id = :id
         LIMIT 1'
    );
    $stmt->execute([':id' => (int)$_SESSION['user_id']]);
    $row = $stmt->fetch();

    if ($row) {
        $_SESSION['nama'] = (string)$row['nama'];
        $_SESSION['role'] = (string)$row['role'];

        echo json_encode([
            'csrf_token' => $csrf,
            'user'       => [
                'id'                => (int)$row['id'],
                'nama'              => (string)$row['nama'],
                'email'             => (string)$row['email'],
                'role'              => (string)$row['role'],
                'no_jkn'            => (string)($row['no_jkn'] ?? ''),
                'no_hp'             => (string)($row['no_hp'] ?? ''),
                'instansi'          => (string)($row['instansi'] ?? ''),
                'kecamatan'         => (string)($row['kecamatan'] ?? ''),
                'profile_completed' => (bool)$row['profile_completed'],
            ],
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }
} catch (Throwable $e) {
    error_log('[SITRA ME ERROR] ' . $e->getMessage());
}

echo json_encode([
    'csrf_token' => $csrf,
    'user'       => [
        'id'                => (int)$_SESSION['user_id'],
        'nama'              => (string)($_SESSION['nama'] ?? ''),
        'email'             => '',
        'role'              => (string)($_SESSION['role'] ?? 'viewer'),
        'no_jkn'            => '',
        'no_hp'             => '',
        'instansi'          => '',
        'kecamatan'         => '',
        'profile_completed' => false,
    ],
], JSON_UNESCAPED_UNICODE);
