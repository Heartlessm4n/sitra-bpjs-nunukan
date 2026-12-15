<?php
declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/vendor/autoload.php';

use Dotenv\Dotenv;

$dotenv = Dotenv::createImmutable(dirname(__DIR__, 2));
$dotenv->safeLoad();

function envRequired(string $key): string {
    $value = $_ENV[$key] ?? getenv($key);
    if ($value === false || $value === '') {
        throw new RuntimeException("Konfigurasi environment {$key} belum diset.");
    }
    return (string)$value;
}

function getDbConnection(): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) return $pdo;

    $host = envRequired('DB_HOST');
    $port = $_ENV['DB_PORT'] ?? '3306';
    $name = envRequired('DB_NAME');
    $user = envRequired('DB_USER');
    $pass = $_ENV['DB_PASS'] ?? '';

    $dsn = "mysql:host={$host};port={$port};dbname={$name};charset=utf8mb4";

    $pdo = new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);

    return $pdo;
}