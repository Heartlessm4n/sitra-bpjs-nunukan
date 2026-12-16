<?php
// api/google-login.php
declare(strict_types=1);

ini_set('display_errors', '0');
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

$credential = trim((string)($data['credential'] ?? ''));
if ($credential === '') {
    http_response_code(422);
    echo json_encode(['error' => 'Token Google tidak ditemukan']);
    exit;
}

$expectedClientId = $_ENV['GOOGLE_CLIENT_ID']
    ?? getenv('GOOGLE_CLIENT_ID')
    ?: '736068599753-f668p9g2rubfkj7lkotkq25gf24utr7p.apps.googleusercontent.com';

function verifyGoogleIdToken(string $idToken, ?string &$failReason = null): ?array {
    $url = 'https://oauth2.googleapis.com/tokeninfo?id_token=' . rawurlencode($idToken);
    $body = null;

    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT        => 10,
            CURLOPT_SSL_VERIFYPEER => true,
        ]);
        $res = curl_exec($ch);
        $errno = curl_errno($ch);
        $err = curl_error($ch);
        $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        // Fallback khusus lokal Windows jika php.ini belum memiliki cacert.pem (CURLE_SSL_CACERT = 60)
        if ($res === false && $errno === 60 && ($_ENV['APP_ENV'] ?? 'local') !== 'production') {
            $ch2 = curl_init($url);
            curl_setopt_array($ch2, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT        => 10,
                CURLOPT_SSL_VERIFYPEER => false,
            ]);
            $res = curl_exec($ch2);
            $status = (int)curl_getinfo($ch2, CURLINFO_HTTP_CODE);
            $err = curl_error($ch2);
            curl_close($ch2);
        }

        if (is_string($res) && $status === 200) {
            $body = $res;
        } else {
            $failReason = $err !== '' ? "Koneksi verifikasi Google gagal: {$err}" : "Status tokeninfo HTTP {$status}";
        }
    } else {
        $ctx = stream_context_create(['http' => ['timeout' => 10, 'ignore_errors' => true]]);
        $res = @file_get_contents($url, false, $ctx);
        if (is_string($res) && $res !== '') {
            $body = $res;
        } else {
            $failReason = 'Gagal menghubungi server verifikasi Google';
        }
    }

    if (!is_string($body) || $body === '') {
        return null;
    }

    $payload = json_decode($body, true);
    return is_array($payload) ? $payload : null;
}

$verifyReason = null;
$tokenInfo = verifyGoogleIdToken($credential, $verifyReason);
if (!$tokenInfo) {
    http_response_code(401);
    echo json_encode(['error' => $verifyReason ?: 'Token Google gagal diverifikasi']);
    exit;
}
if (($tokenInfo['aud'] ?? '') !== $expectedClientId) {
    http_response_code(401);
    echo json_encode(['error' => 'Client ID Google tidak cocok dengan aplikasi ini']);
    exit;
}

$emailVerified = ($tokenInfo['email_verified'] ?? false);
$isVerified = $emailVerified === true || $emailVerified === 'true' || $emailVerified === '1';
$email = strtolower(trim((string)($tokenInfo['email'] ?? '')));
$nama = trim((string)($tokenInfo['name'] ?? ''));

if (!$isVerified || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(401);
    echo json_encode(['error' => 'Email akun Google belum terverifikasi']);
    exit;
}

if ($nama === '') {
    $nama = strstr($email, '@', true) ?: 'Pengunjung SITRA';
}
$nama = mb_substr($nama, 0, 120);

try {
    $pdo = getDbConnection();
    $stmt = $pdo->prepare(
        'SELECT id, nama, email, role, no_jkn, no_hp, instansi, kecamatan, profile_completed FROM users WHERE email = :email LIMIT 1'
    );
    $stmt->execute([':email' => $email]);
    $user = $stmt->fetch();

    if (!$user) {
        $randomPasswordHash = password_hash(bin2hex(random_bytes(32)), PASSWORD_DEFAULT);
        $stmtInsert = $pdo->prepare(
            'INSERT INTO users (nama, email, password_hash, role, profile_completed)
             VALUES (:nama, :email, :password_hash, :role, 0)'
        );
        $stmtInsert->execute([
            ':nama'          => $nama,
            ':email'         => $email,
            ':password_hash' => $randomPasswordHash,
            ':role'          => 'viewer',
        ]);
        $userId = (int)$pdo->lastInsertId();
        $role = 'viewer';
        $noJkn = '';
        $noHp = '';
        $instansi = '';
        $kecamatan = '';
        $profileCompleted = false;
    } else {
        $userId = (int)$user['id'];
        $nama = (string)$user['nama'];
        $role = (string)$user['role'];
        $noJkn = (string)($user['no_jkn'] ?? '');
        $noHp = (string)($user['no_hp'] ?? '');
        $instansi = (string)($user['instansi'] ?? '');
        $kecamatan = (string)($user['kecamatan'] ?? '');
        $profileCompleted = (bool)$user['profile_completed'];
    }

    session_regenerate_id(true);
    $_SESSION['user_id'] = $userId;
    $_SESSION['nama']    = $nama;
    $_SESSION['role']    = $role;

    echo json_encode([
        'message'    => 'Login Google berhasil',
        'csrf_token' => getCsrfToken(),
        'user'       => [
            'id'                => $userId,
            'nama'              => $nama,
            'email'             => $email,
            'role'              => $role,
            'no_jkn'            => $noJkn,
            'no_hp'             => $noHp,
            'instansi'          => $instansi,
            'kecamatan'         => $kecamatan,
            'profile_completed' => $profileCompleted,
        ],
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    error_log('[SITRA GOOGLE LOGIN ERROR] ' . $e->getMessage());
    http_response_code(500);
    echo json_encode(['error' => 'Gagal memproses login Google pada server']);
}
