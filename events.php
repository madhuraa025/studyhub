<?php
// api/events.php
require_once '../config.php';
set_api_headers();

$user_id = get_current_user_id();
$pdo = get_db_connection();
$method = $_SERVER['REQUEST_METHOD'];
$input = json_input();
$id = $_GET['id'] ?? ($input['id'] ?? null);

try {
    if ($method === 'GET') {
        $sql = "SELECT id, title, event_date, event_time, created_at FROM events WHERE user_id = :user_id ORDER BY event_date ASC, event_time ASC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute(['user_id' => $user_id]);
        echo json_encode(['ok' => true, 'events' => $stmt->fetchAll()]);
    } elseif ($method === 'POST') {
        $title = $input['title'] ?? null; $date = $input['date'] ?? null; $time = $input['time'] ?? 'All day';
        if (empty($title) || empty($date)) { http_response_code(400); echo json_encode(['ok' => false, 'error' => 'Title and date required.']); return; }
        
        $sql = "INSERT INTO events (user_id, title, event_date, event_time) VALUES (:user_id, :title, :event_date, :event_time)";
        $stmt = $pdo->prepare($sql);
        $stmt->execute(['user_id' => $user_id, 'title' => $title, 'event_date' => $date, 'event_time' => $time]);
        echo json_encode(['ok' => true, 'message' => 'Event added.', 'id' => $pdo->lastInsertId()]);
    } elseif ($method === 'DELETE') {
        if (empty($id)) { http_response_code(400); echo json_encode(['ok' => false, 'error' => 'Missing ID.']); return; }
        $sql = "DELETE FROM events WHERE id = :id AND user_id = :user_id";
        $stmt = $pdo->prepare($sql);
        $stmt->execute(['id' => $id, 'user_id' => $user_id]);
        if ($stmt->rowCount() === 0) { http_response_code(404); echo json_encode(['ok' => false, 'error' => 'Event not found.']); return; }
        echo json_encode(['ok' => true, 'message' => 'Event deleted.']);
    } else {
        http_response_code(405); echo json_encode(['ok' => false, 'error' => 'Method not supported']);
    }
} catch (PDOException $e) {
    http_response_code(500); echo json_encode(['ok' => false, 'error' => 'Database error', 'details' => $e->getMessage()]);
}
?>