<?php
declare(strict_types=1);

require_once __DIR__ . '/config/security.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

// 1. GET Method - Mengambil data agenda & presensi dari MySQL menggunakan Prepared Statements
if ($method === 'GET') {
    try {
        $db = getDbConnection();
        $search = trim((string)($_GET['q'] ?? ''));

        if ($search !== '') {
            $stmt = $db->prepare(
                'SELECT id, nama, kecamatan, jumlah, kontak_instansi, tanggal,
                        status_bpjs, catatan_bpjs, is_read_user
                 FROM agenda_sosialisasi
                 WHERE nama LIKE :q1 OR kecamatan LIKE :q2 OR status_bpjs LIKE :q3
                 ORDER BY tanggal ASC, id DESC'
            );
            $like = "%{$search}%";
            $stmt->execute([':q1' => $like, ':q2' => $like, ':q3' => $like]);
        } else {
            $stmt = $db->query(
                'SELECT id, nama, kecamatan, jumlah, kontak_instansi, tanggal,
                        status_bpjs, catatan_bpjs, is_read_user
                 FROM agenda_sosialisasi
                 ORDER BY tanggal ASC, id DESC'
            );
        }

        $agenda = $stmt->fetchAll();

        $presensiStmt = $db->query(
            'SELECT id, agenda_nama AS agendaNama, no_jkn AS noJkn, nama_peserta AS namaPeserta,
                    instansi, no_hp AS noHp, paham, puas
             FROM presensi_evaluasi
             ORDER BY id DESC'
        );
        $presensi = $presensiStmt->fetchAll();

        http_response_code(200);
        echo json_encode([
            'status'   => 'success',
            'agenda'   => $agenda,
            'presensi' => $presensi,
        ], JSON_UNESCAPED_UNICODE);
    } catch (Throwable $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => 'Gagal terhubung ke database'], JSON_UNESCAPED_UNICODE);
    }
    exit;
}

// 2. POST Method - Wajib Login + Validasi CSRF Token + Prepared Statements
if ($method === 'POST') {
    $user = requireLogin();
    $csrfHeader = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? null;
    verifyCsrfToken($csrfHeader);

    try {
        $input = file_get_contents('php://input');
        $payload = json_decode($input ?: '{}', true, 512, JSON_THROW_ON_ERROR);
        if (!is_array($payload)) {
            throw new JsonException('Payload harus berupa objek JSON');
        }
    } catch (JsonException $e) {
        http_response_code(400);
        echo json_encode(['error' => 'Format JSON tidak valid'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $action = (string)($payload['action'] ?? '');

    try {
        $db = getDbConnection();

        // A. Simpan Pengajuan Kegiatan Baru
        if ($action === 'create_agenda') {
            $nama = htmlspecialchars(trim((string)($payload['nama'] ?? '')), ENT_QUOTES | ENT_HTML5, 'UTF-8');
            $kecamatan = trim((string)($payload['kecamatan'] ?? ''));
            $jumlah = (int)($payload['jumlah'] ?? 0);
            $kontakInstansi = htmlspecialchars(trim((string)($payload['kontakInstansi'] ?? '')), ENT_QUOTES | ENT_HTML5, 'UTF-8');
            $tanggal = trim((string)($payload['tanggal'] ?? ''));

            $allowedKecamatan = ['Nunukan', 'Nunukan Selatan', 'Sebatik', 'Krayan', 'Lumbis'];
            $validDate = DateTime::createFromFormat('Y-m-d', $tanggal);

            if (mb_strlen($nama) < 3 || mb_strlen($nama) > 180 || !in_array($kecamatan, $allowedKecamatan, true) || $jumlah < 1 || !$validDate) {
                http_response_code(422);
                echo json_encode(['error' => 'Data pengajuan agenda tidak valid.'], JSON_UNESCAPED_UNICODE);
                exit;
            }

            $statusDefault = 'Menunggu Konfirmasi';
            $catatanDefault = 'Pengajuan diterima oleh BPJS Kesehatan Kantor Kabupaten Nunukan.';

            $stmt = $db->prepare(
                'INSERT INTO agenda_sosialisasi
                    (nama, kecamatan, jumlah, kontak_instansi, tanggal, status_bpjs, catatan_bpjs, is_read_user, created_by)
                 VALUES
                    (:nama, :kecamatan, :jumlah, :kontak_instansi, :tanggal, :status_bpjs, :catatan_bpjs, 1, :created_by)'
            );
            $stmt->execute([
                ':nama'            => $nama,
                ':kecamatan'       => $kecamatan,
                ':jumlah'          => $jumlah,
                ':kontak_instansi' => $kontakInstansi !== '' ? $kontakInstansi : null,
                ':tanggal'         => $tanggal,
                ':status_bpjs'     => $statusDefault,
                ':catatan_bpjs'    => $catatanDefault,
                ':created_by'      => $user['id'],
            ]);

            http_response_code(201);
            echo json_encode([
                'message'      => 'Pengajuan agenda berhasil disimpan ke MySQL',
                'id'           => (int)$db->lastInsertId(),
                'status_bpjs'  => $statusDefault,
                'catatan_bpjs' => $catatanDefault,
                'is_read_user' => 1,
            ], JSON_UNESCAPED_UNICODE);
            exit;
        }

        // B. Simpan Presensi & Evaluasi Peserta
        if ($action === 'create_presensi') {
            $agendaNama = htmlspecialchars(trim((string)($payload['agendaNama'] ?? 'Agenda Sosialisasi')), ENT_QUOTES | ENT_HTML5, 'UTF-8');
            $noJkn = preg_replace('/\D/', '', (string)($payload['noJkn'] ?? ''));
            $namaPeserta = htmlspecialchars(trim((string)($payload['namaPeserta'] ?? '')), ENT_QUOTES | ENT_HTML5, 'UTF-8');
            $instansi = htmlspecialchars(trim((string)($payload['instansi'] ?? '')), ENT_QUOTES | ENT_HTML5, 'UTF-8');
            $noHp = preg_replace('/[^0-9+]/', '', (string)($payload['noHp'] ?? ''));
            $paham = (int)($payload['paham'] ?? 0);
            $puas = (int)($payload['puas'] ?? 0);

            if (strlen($noJkn) !== 13 || mb_strlen($namaPeserta) < 2 || mb_strlen($instansi) < 2 || strlen($noHp) < 9) {
                http_response_code(422);
                echo json_encode(['error' => 'Data presensi tidak valid (No. JKN harus 13 digit).'], JSON_UNESCAPED_UNICODE);
                exit;
            }

            if ($paham < 1 || $paham > 5 || $puas < 1 || $puas > 5) {
                http_response_code(422);
                echo json_encode(['error' => 'Skor evaluasi harus bernilai 1 sampai 5.'], JSON_UNESCAPED_UNICODE);
                exit;
            }

            $stmt = $db->prepare(
                'INSERT INTO presensi_evaluasi
                    (agenda_nama, no_jkn, nama_peserta, instansi, no_hp, paham, puas, created_by)
                 VALUES
                    (:agenda_nama, :no_jkn, :nama_peserta, :instansi, :no_hp, :paham, :puas, :created_by)'
            );
            $stmt->execute([
                ':agenda_nama'  => $agendaNama,
                ':no_jkn'       => $noJkn,
                ':nama_peserta' => $namaPeserta,
                ':instansi'     => $instansi,
                ':no_hp'        => $noHp,
                ':paham'        => $paham,
                ':puas'         => $puas,
                ':created_by'   => $user['id'],
            ]);

            http_response_code(201);
            echo json_encode([
                'message' => 'Data presensi & evaluasi berhasil disimpan ke MySQL',
                'id'      => (int)$db->lastInsertId(),
            ], JSON_UNESCAPED_UNICODE);
            exit;
        }

        // C. Admin ACC / Update Status & Kirim Notifikasi Balasan BPJS ke User
        if ($action === 'update_status_bpjs') {
            requireRole(['admin']);

            $id = (int)($payload['id'] ?? 0);
            $statusBpjs = trim((string)($payload['statusBpjs'] ?? ''));
            $catatanBpjs = htmlspecialchars(trim((string)($payload['catatanBpjs'] ?? '')), ENT_QUOTES | ENT_HTML5, 'UTF-8');

            $allowedStatus = ['Menunggu Konfirmasi', 'Disetujui & Terjadwal', 'Perlu Konfirmasi Ulang', 'Ditolak'];
            if ($id <= 0 || !in_array($statusBpjs, $allowedStatus, true) || mb_strlen($catatanBpjs) < 3) {
                http_response_code(422);
                echo json_encode(['error' => 'Status atau catatan balasan BPJS tidak valid.'], JSON_UNESCAPED_UNICODE);
                exit;
            }

            $stmt = $db->prepare(
                'UPDATE agenda_sosialisasi
                 SET status_bpjs = :status_bpjs,
                     catatan_bpjs = :catatan_bpjs,
                     is_read_user = 0,
                     notif_dibaca_at = NULL
                 WHERE id = :id'
            );
            $stmt->execute([
                ':status_bpjs'  => $statusBpjs,
                ':catatan_bpjs' => $catatanBpjs,
                ':id'           => $id,
            ]);

            http_response_code(200);
            echo json_encode([
                'message'      => 'Status & notifikasi balasan BPJS berhasil dikirim',
                'is_read_user' => 0,
            ], JSON_UNESCAPED_UNICODE);
            exit;
        }

        // D. Tandai Notifikasi Balasan BPJS Sudah Dibaca oleh User
        if ($action === 'mark_notif_read') {
            $id = (int)($payload['id'] ?? 0);

            if ($id > 0) {
                $stmt = $db->prepare(
                    'UPDATE agenda_sosialisasi
                     SET is_read_user = 1, notif_dibaca_at = CURRENT_TIMESTAMP
                     WHERE id = :id'
                );
                $stmt->execute([':id' => $id]);
            } else {
                $db->query(
                    'UPDATE agenda_sosialisasi
                     SET is_read_user = 1, notif_dibaca_at = CURRENT_TIMESTAMP
                     WHERE is_read_user = 0'
                );
            }

            http_response_code(200);
            echo json_encode(['ok' => true], JSON_UNESCAPED_UNICODE);
            exit;
        }

        // E. Hapus Pengajuan (Khusus Admin)
        if ($action === 'delete_agenda') {
            requireRole(['admin']);
            $id = (int)($payload['id'] ?? 0);
            if ($id <= 0) {
                http_response_code(422);
                echo json_encode(['error' => 'ID agenda tidak valid.'], JSON_UNESCAPED_UNICODE);
                exit;
            }

            $stmt = $db->prepare('DELETE FROM agenda_sosialisasi WHERE id = :id');
            $stmt->execute([':id' => $id]);

            http_response_code(200);
            echo json_encode(['message' => 'Agenda berhasil dihapus'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        http_response_code(400);
        echo json_encode(['error' => 'Action tidak dikenali'], JSON_UNESCAPED_UNICODE);
    } catch (PDOException $e) {
        http_response_code(500);
        echo json_encode(['error' => 'Gagal memproses data di database'], JSON_UNESCAPED_UNICODE);
    }
    exit;
}

header('Allow: GET, POST');
http_response_code(405);
echo json_encode(['error' => 'Method ' . $method . ' tidak diizinkan'], JSON_UNESCAPED_UNICODE);