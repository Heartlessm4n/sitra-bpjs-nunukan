<?php
// api/register.php
declare(strict_types=1);

require_once __DIR__ . '/config/security.php';

if (session_status() !== PHP_SESSION_ACTIVE) {
    session_start();
}

header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method harus POST']);
    exit;
}

$raw = file_get_contents('php://input');
$input = json_decode($raw ?: '', true);
if (!is_array($input)) {
    $input = $_POST;
}

$nama = trim((string) ($input['nama'] ?? ''));
$email = strtolower(trim((string) ($input['email'] ?? '')));
$password = (string) ($input['password'] ?? '');

if ($nama === '' || mb_strlen($nama) < 3) {
    http_response_code(422);
    echo json_encode(['error' => 'Nama lengkap minimal 3 karakter']);
    exit;
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(422);
    echo json_encode(['error' => 'Format email tidak valid']);
    exit;
}

if (strlen($password) < 6) {
    http_response_code(422);
    echo json_encode(['error' => 'Password minimal 6 karakter']);
    exit;
}

try {
    if (!isset($pdo) && function_exists('getDBConnection')) {
        $pdo = getDBConnection();
    }

    if (!isset($pdo) || !($pdo instanceof PDO)) {
        throw new RuntimeException('Koneksi database tidak tersedia');
    }

    $stmtCheck = $pdo->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
    $stmtCheck->execute([':email' => $email]);
    if ($stmtCheck->fetch()) {
        http_response_code(409);
        echo json_encode(['error' => 'Email sudah terdaftar, silakan langsung login']);
        exit;
    }

    $role = 'viewer';
    $passwordHash = password_hash($password, PASSWORD_DEFAULT);

    $stmtInsert = $pdo->prepare(
        'INSERT INTO users (nama, email, password_hash, role) VALUES (:nama, :email, :password_hash, :role)'
    );
    $stmtInsert->execute([
        ':nama' => $nama,
        ':email' => $email,
        ':password_hash' => $passwordHash,
        ':role' => $role,
    ]);

    http_response_code(201);
    echo json_encode([
        'message' => 'Pendaftaran berhasil! Silakan masuk menggunakan email dan password Anda.',
        'user' => [
            'nama' => $nama,
            'email' => $email,
            'role' => $role,
        ],
    ]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Terjadi kesalahan saat mendaftarkan akun']);
}