<?php
// config.php - Database Configuration and Global Helpers

// --- Database Configuration (XAMPP Defaults) ---
$db_config = [
    'host'    => 'localhost',
    'user'    => 'root',
    'pass'    => '', // <-- CRITICAL FIX: Should be an empty string '' for default setups.
    'db_name' => 'studyhub',
    'port'    => 3306,
    'charset' => 'utf8mb4'
];

// --- Database Connection Function ---
function get_db_connection() {
    global $db_config;
    
    $dsn = "mysql:host={$db_config['host']};dbname={$db_config['db_name']};port={$db_config['port']};charset={$db_config['charset']}";
    
    $options = [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false, 
    ];

    try {
        return new PDO($dsn, $db_config['user'], $db_config['pass'], $options);
    } catch (\PDOException $e) {
        error_log("DB Connection Error: " . $e->getMessage());
        http_response_code(500);
        echo json_encode(["ok" => false, "error" => "Internal server error: Database connection failed."]);
        exit;
    }
}

// --- CORS Header Function (Required for API Calls) ---
function set_api_headers() {
    header('Access-Control-Allow-Origin: *'); // Allows requests from any origin
    header('Content-Type: application/json');
    header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
}


function get_current_user_id() {
    if (!isset($_SESSION['user_id'])) {
        http_response_code(401); // Unauthorized
        echo json_encode(['ok' => false, 'error' => 'Authentication required.']);
        exit;
    }
    return $_SESSION['user_id'];
}

function json_input() {
    $data = json_decode(file_get_contents('php://input'), true);
    return is_array($data) ? $data : [];
}
?>