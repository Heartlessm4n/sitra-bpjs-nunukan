<?php
// api/seed_user.php
declare(strict_types=1);

require_once __DIR__ . '/config/database.php';

if (PHP_SAPI !== 'cli' && ($_SERVER['REMOTE_ADDR'] ?? '') !== '127.0.0.1' && ($_SERVER['REMOTE_ADDR'] ?? '') !== '::1') {
    http_response_code(403);
    exit('Akses seed dibatasi hanya untuk lokal/CLI.');
}

$seedAccounts = [
    ['Admin BPJS Nunukan', 'admin@sitra-nunukan.local', 'Admin#2026', 'admin'],
    ['Petugas Sosialisasi', 'petugas@sitra-nunukan.local', 'Petugas#2026', 'petugas'],
    ['Viewer Instansi', 'viewer@sitra-nunukan.local', 'Viewer#2026', 'viewer'],
];

try {
    $pdo = getDbConnection();
    $stmt = $pdo->prepare(
        'INSERT INTO users (nama, email, password_hash, role)
         VALUES (:nama, :email, :password_hash, :role)
         ON DUPLICATE KEY UPDATE
             nama = VALUES(nama),
             password_hash = VALUES(password_hash),
             role = VALUES(role)'
    );

    foreach ($seedAccounts as [$nama, $email, $plainPassword, $role]) {
        $stmt->execute([
            'nama'          => $nama,
            'email'         => $email,
            'password_hash' => password_hash($plainPassword, PASSWORD_DEFAULT),
            'role'          => $role,
        ]);
    }

    echo "Seed akun selesai.\n";
} catch (Throwable $e) {
    error_log('[SITRA SEED ERROR] ' . $e->getMessage());
    http_response_code(500);
    echo "Gagal menjalankan seed user.\n";
}