<?php
// api/sessions.php
require_once '../config.php';
set_api_headers();

$user_id = get_current_user_id();
$pdo = get_db_connection();
$method = $_SERVER['REQUEST_METHOD'];
$input = json_input();

try {
    if ($method === 'GET') {
        // SQL UPDATE: Select 'session_at' instead of 'date'
        $sql = "SELECT type, duration_minutes, session_at as date FROM sessions WHERE user_id = :user_id ORDER BY session_at DESC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute(['user_id' => $user_id]);
        echo json_encode(['ok' => true, 'sessions' => $stmt->fetchAll()]);
    } elseif ($method === 'POST') {
        $type = $input['type'] ?? null;
        $duration_minutes = $input['duration_minutes'] ?? null;
        
        if (empty($type) || empty($duration_minutes)) { 
            http_response_code(400); 
            echo json_encode(['ok' => false, 'error' => 'Missing data.']); 
            return; 
        }

        // SQL UPDATE: Insert into 'session_at' instead of 'date'
        $sql = "INSERT INTO sessions (user_id, type, duration_minutes, session_at) VALUES (:user_id, :type, :duration_minutes, NOW())";
        $stmt = $pdo->prepare($sql);
        $stmt->execute(['user_id' => $user_id, 'type' => $type, 'duration_minutes' => $duration_minutes]);
        echo json_encode(['ok' => true, 'message' => 'Session logged.']);
    } else {
        http_response_code(405); 
        echo json_encode(['ok' => false, 'error' => 'Method not supported']);
    }
} catch (PDOException $e) {
    http_response_code(500); 
    echo json_encode(['ok' => false, 'error' => 'Database error', 'details' => $e->getMessage()]);
}
?>