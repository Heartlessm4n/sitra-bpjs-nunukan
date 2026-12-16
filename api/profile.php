<?php
// api/profile.php
declare(strict_types=1);

require_once __DIR__ . '/config/security.php';

header('Content-Type: application/json; charset=utf-8');
startSecureSession();

$authUser = requireLogin();
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    try {
        $pdo = getDbConnection();
        $stmt = $pdo->prepare(
            'SELECT id, nama, email, role, no_jkn, no_hp, instansi, kecamatan, profile_completed
             FROM users
             WHERE id = :id
             LIMIT 1'
        );
        $stmt->execute([':id' => $authUser['id']]);
        $row = $stmt->fetch();

        if (!$row) {
            http_response_code(404);
            echo json_encode(['error' => 'Akun tidak ditemukan']);
            exit;
        }

        echo json_encode([
            'csrf_token' => getCsrfToken(),
            'user' => [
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
    } catch (Throwable $e) {
        error_log('[SITRA PROFILE GET ERROR] ' . $e->getMessage());
        http_response_code(500);
        echo json_encode(['error' => 'Gagal memuat profil pengguna']);
    }
    exit;
}

if ($method === 'POST') {
    $csrfHeader = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? null;
    verifyCsrfToken($csrfHeader);

    $raw = file_get_contents('php://input');
    $payload = json_decode($raw ?: '', true);
    if (!is_array($payload)) {
        http_response_code(400);
        echo json_encode(['error' => 'Format JSON tidak valid']);
        exit;
    }

    $nama = htmlspecialchars(trim((string)($payload['nama'] ?? '')), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $noJkn = preg_replace('/\D/', '', (string)($payload['no_jkn'] ?? ''));
    $noHp = preg_replace('/[^0-9+]/', '', (string)($payload['no_hp'] ?? ''));
    $instansi = htmlspecialchars(trim((string)($payload['instansi'] ?? '')), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $kecamatan = trim((string)($payload['kecamatan'] ?? ''));

    $allowedKecamatan = ['Nunukan', 'Nunukan Selatan', 'Sebatik', 'Krayan', 'Lumbis'];

    if (mb_strlen($nama) < 3 || mb_strlen($nama) > 120) {
        http_response_code(422);
        echo json_encode(['error' => 'Nama lengkap minimal 3 karakter.']);
        exit;
    }
    if (strlen($noJkn) !== 13) {
        http_response_code(422);
        echo json_encode(['error' => 'Nomor JKN / BPJS harus tepat 13 digit angka.']);
        exit;
    }
    if (strlen($noHp) < 9 || strlen($noHp) > 20) {
        http_response_code(422);
        echo json_encode(['error' => 'Nomor HP / WhatsApp minimal 9 digit.']);
        exit;
    }
    if (mb_strlen($instansi) < 2 || mb_strlen($instansi) > 150) {
        http_response_code(422);
        echo json_encode(['error' => 'Asal instansi / perusahaan wajib diisi.']);
        exit;
    }
    if (!in_array($kecamatan, $allowedKecamatan, true)) {
        http_response_code(422);
        echo json_encode(['error' => 'Silakan pilih kecamatan yang valid.']);
        exit;
    }

    try {
        $pdo = getDbConnection();
        $stmt = $pdo->prepare(
            'UPDATE users
             SET nama = :nama,
                 no_jkn = :no_jkn,
                 no_hp = :no_hp,
                 instansi = :instansi,
                 kecamatan = :kecamatan,
                 profile_completed = 1
             WHERE id = :id'
        );
        $stmt->execute([
            ':nama'      => $nama,
            ':no_jkn'    => $noJkn,
            ':no_hp'     => $noHp,
            ':instansi'  => $instansi,
            ':kecamatan' => $kecamatan,
            ':id'        => $authUser['id'],
        ]);

        $_SESSION['nama'] = $nama;

        $stmtFetch = $pdo->prepare(
            'SELECT id, nama, email, role, no_jkn, no_hp, instansi, kecamatan, profile_completed
             FROM users WHERE id = :id LIMIT 1'
        );
        $stmtFetch->execute([':id' => $authUser['id']]);
        $row = $stmtFetch->fetch();

        echo json_encode([
            'message'    => 'Data diri berhasil disimpan! Anda sekarang dapat mengakses seluruh layanan SITRA.',
            'csrf_token' => getCsrfToken(),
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
    } catch (Throwable $e) {
        error_log('[SITRA PROFILE POST ERROR] ' . $e->getMessage());
        http_response_code(500);
        echo json_encode(['error' => 'Gagal menyimpan data diri ke database']);
    }
    exit;
}

header('Allow: GET, POST');
http_response_code(405);
echo json_encode(['error' => 'Method tidak diizinkan']);
