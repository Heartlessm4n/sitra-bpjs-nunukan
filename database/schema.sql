-- Schema bersih SITRA BPJS Kesehatan Kab. Nunukan (Siap Import di phpMyAdmin / Hosting)
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `users` (
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `nama` VARCHAR(120) NOT NULL,
    `email` VARCHAR(190) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `role` ENUM('admin', 'petugas', 'viewer') NOT NULL DEFAULT 'viewer',
    `no_jkn` VARCHAR(13) NULL,
    `no_hp` VARCHAR(30) NULL,
    `instansi` VARCHAR(150) NULL,
    `kecamatan` VARCHAR(80) NULL,
    `profile_completed` TINYINT(1) NOT NULL DEFAULT 0,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `agenda_sosialisasi` (
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `nama` VARCHAR(180) NOT NULL,
    `kecamatan` VARCHAR(80) NOT NULL,
    `jumlah` INT UNSIGNED NOT NULL DEFAULT 0,
    `kontak_instansi` VARCHAR(120) NULL,
    `tanggal` DATE NOT NULL,
    `status_bpjs` VARCHAR(60) NOT NULL DEFAULT 'Menunggu Konfirmasi',
    `catatan_bpjs` TEXT NULL,
    `is_read_user` TINYINT(1) NOT NULL DEFAULT 1,
    `notif_dibaca_at` TIMESTAMP NULL DEFAULT NULL,
    `created_by` INT UNSIGNED NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `presensi_evaluasi` (
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `agenda_nama` VARCHAR(180) NOT NULL,
    `no_jkn` VARCHAR(13) NOT NULL,
    `nama_peserta` VARCHAR(120) NOT NULL,
    `instansi` VARCHAR(150) NOT NULL,
    `no_hp` VARCHAR(30) NOT NULL,
    `paham` TINYINT UNSIGNED NOT NULL,
    `puas` TINYINT UNSIGNED NOT NULL,
    `created_by` INT UNSIGNED NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;



INSERT IGNORE INTO users (nama, email, password_hash, role, profile_completed) VALUES ('Admin BPJS Nunukan', 'admin@sitra-nunukan.local', '$2y$12$qOw.fkrYEwl2HtYfLecIs.pdu2xscX2yxu4QbHtq4KLz09At72fS6', 'admin', 1);
