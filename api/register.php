<?php
// api/register.php - Dinonaktifkan karena pengunjung menggunakan Login Google
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
http_response_code(403);
echo json_encode([
    'error' => 'Pendaftaran manual dinonaktifkan. Pengunjung silakan masuk menggunakan akun Google.',
], JSON_UNESCAPED_UNICODE);
