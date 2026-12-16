<?php
// api/login.php
declare(strict_types=1);

require_once __DIR__ . '/config/security.php';

header('Content-Type: application/json; charset=utf-8');
startSecureSession();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method harus POST']);
    exit;
}

$raw = file_get_contents('php://input');
$decoded = is_string($raw) ? json_decode($raw, true) : null;
$data = is_array($decoded) ? $decoded : $_POST;

$email = trim((string)($data['email'] ?? ''));
$password = (string)($data['password'] ?? '');

if ($email === '' || $password === '') {
    http_response_code(422);
    echo json_encode(['error' => 'Email dan password wajib diisi']);
    exit;
}

try {
    $pdo = getDbConnection();
    $stmt = $pdo->prepare(
        'SELECT id, nama, email, password_hash, role FROM users WHERE email = :email LIMIT 1'
    );
    $stmt->execute(['email' => $email]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, (string)$user['password_hash'])) {
        http_response_code(401);
        echo json_encode(['error' => 'Email atau password salah']);
        exit;
    }

    $role = strtolower((string)$user['role']);
    if (!in_array($role, ['admin', 'petugas'], true)) {
        http_response_code(403);
        echo json_encode(['error' => 'Akun pengunjung silakan masuk melalui tab Pengunjung (Login Google)']);
        exit;
    }

    session_regenerate_id(true);
    $_SESSION['user_id'] = (int)$user['id'];
    $_SESSION['nama']    = (string)$user['nama'];
    $_SESSION['role']    = (string)$user['role'];

    echo json_encode([
        'message'    => 'Login berhasil',
        'csrf_token' => getCsrfToken(),
        'user'       => [
            'id'   => (int)$user['id'],
            'nama' => (string)$user['nama'],
            'role' => (string)$user['role'],
        ],
    ]);
} catch (Throwable $e) {
    error_log('[SITRA LOGIN ERROR] ' . $e->getMessage());
    http_response_code(500);
    echo json_encode(['error' => 'Terjadi kesalahan pada server']);
}