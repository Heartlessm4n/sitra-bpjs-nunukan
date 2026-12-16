<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('Script setup hanya boleh dijalankan melalui CLI.');
}

require_once dirname(__DIR__) . '/vendor/autoload.php';

use Dotenv\Dotenv;

$dotenv = Dotenv::createImmutable(dirname(__DIR__));
$dotenv->safeLoad();

$host = $_ENV['DB_HOST'] ?? getenv('DB_HOST') ?: '127.0.0.1';
$port = $_ENV['DB_PORT'] ?? getenv('DB_PORT') ?: '3306';
$name = $_ENV['DB_NAME'] ?? getenv('DB_NAME') ?: 'pemweb_obe';
$user = $_ENV['DB_USER'] ?? getenv('DB_USER') ?: 'root';
$pass = $_ENV['DB_PASS'] ?? getenv('DB_PASS') ?: '';

try {
    $pdo = new PDO(
        "mysql:host={$host};port={$port};charset=utf8mb4",
        $user,
        $pass,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]
    );

    $safeDb = str_replace('`', '``', $name);
    $pdo->exec("CREATE DATABASE IF NOT EXISTS `{$safeDb}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    $pdo->exec("USE `{$safeDb}`");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS users (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            nama VARCHAR(120) NOT NULL,
            email VARCHAR(190) NOT NULL UNIQUE,
            password_hash VARCHAR(255) NOT NULL,
            role ENUM('admin', 'petugas', 'viewer') NOT NULL DEFAULT 'viewer',
            no_jkn VARCHAR(13) NULL,
            no_hp VARCHAR(30) NULL,
            instansi VARCHAR(150) NULL,
            kecamatan VARCHAR(80) NULL,
            profile_completed TINYINT(1) NOT NULL DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");

    $existingCols = $pdo->query("SHOW COLUMNS FROM users")->fetchAll(PDO::FETCH_COLUMN);
    $alterCols = [
        'no_jkn'            => 'ADD COLUMN no_jkn VARCHAR(13) NULL AFTER role',
        'no_hp'             => 'ADD COLUMN no_hp VARCHAR(30) NULL AFTER no_jkn',
        'instansi'          => 'ADD COLUMN instansi VARCHAR(150) NULL AFTER no_hp',
        'kecamatan'         => 'ADD COLUMN kecamatan VARCHAR(80) NULL AFTER instansi',
        'profile_completed' => 'ADD COLUMN profile_completed TINYINT(1) NOT NULL DEFAULT 0 AFTER kecamatan',
    ];
    foreach ($alterCols as $col => $sql) {
        if (!in_array($col, $existingCols, true)) {
            $pdo->exec("ALTER TABLE users {$sql}");
        }
    }

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS agenda_sosialisasi (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            nama VARCHAR(180) NOT NULL,
            kecamatan VARCHAR(80) NOT NULL,
            jumlah INT UNSIGNED NOT NULL DEFAULT 0,
            kontak_instansi VARCHAR(120) NULL,
            tanggal DATE NOT NULL,
            status_bpjs VARCHAR(60) NOT NULL DEFAULT 'Menunggu Konfirmasi',
            catatan_bpjs TEXT NULL,
            is_read_user TINYINT(1) NOT NULL DEFAULT 1,
            notif_dibaca_at TIMESTAMP NULL DEFAULT NULL,
            created_by INT UNSIGNED NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS presensi_evaluasi (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            agenda_nama VARCHAR(180) NOT NULL,
            no_jkn VARCHAR(13) NOT NULL,
            nama_peserta VARCHAR(120) NOT NULL,
            instansi VARCHAR(150) NOT NULL,
            no_hp VARCHAR(30) NOT NULL,
            paham TINYINT UNSIGNED NOT NULL,
            puas TINYINT UNSIGNED NOT NULL,
            created_by INT UNSIGNED NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");

    $userCount = (int)$pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
    if ($userCount === 0) {
        $seedAccounts = [
            ['Admin BPJS Nunukan', 'admin@sitra-nunukan.local', 'Admin#2026', 'admin'],
            ['Petugas Sosialisasi', 'petugas@sitra-nunukan.local', 'Petugas#2026', 'petugas'],
            ['Viewer Instansi', 'viewer@sitra-nunukan.local', 'Viewer#2026', 'viewer'],
        ];
        $stmt = $pdo->prepare(
            'INSERT INTO users (nama, email, password_hash, role) VALUES (:nama, :email, :password_hash, :role)'
        );
        foreach ($seedAccounts as [$nama, $email, $plainPassword, $role]) {
            $stmt->execute([
                ':nama' => $nama,
                ':email' => $email,
                ':password_hash' => password_hash($plainPassword, PASSWORD_DEFAULT),
                ':role' => $role,
            ]);
        }
        echo "[SITRA] Database '{$name}' siap dan 3 akun default berhasil dibuat.\n";
    } else {
        echo "[SITRA] Database '{$name}' siap.\n";
    }
} catch (Throwable $e) {
    fwrite(STDERR, "[SITRA DB ERROR] Pastikan MySQL di Laragon sudah menyala! Detail: " . $e->getMessage() . "\n");
    exit(1);
}
