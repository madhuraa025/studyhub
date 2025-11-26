<?php
// api/deadlines.php
require_once '../config.php';
set_api_headers();

$user_id = get_current_user_id();
$pdo = get_db_connection();
$method = $_SERVER['REQUEST_METHOD'];
$input = json_input();
$id = $_GET['id'] ?? ($input['id'] ?? null);

try {
    if ($method === 'GET') {
        // SQL UPDATE: Changed 'date' to 'due_date' but aliased it as 'date' for the frontend
        $sql = "SELECT id, title, due_date as date, subject FROM deadlines WHERE user_id = :user_id ORDER BY due_date ASC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute(['user_id' => $user_id]);
        echo json_encode(['ok' => true, 'deadlines' => $stmt->fetchAll()]);
    } elseif ($method === 'POST') {
        $title = $input['title'] ?? null; 
        $date = $input['date'] ?? null; 
        $subject = $input['subject'] ?? null;
        
        if (empty($title) || empty($date)) { 
            http_response_code(400); 
            echo json_encode(['ok' => false, 'error' => 'Title and date required.']); 
            return; 
        }
        
        // SQL UPDATE: Insert into 'due_date' column
        $sql = "INSERT INTO deadlines (user_id, title, due_date, subject) VALUES (:user_id, :title, :date, :subject)";
        $stmt = $pdo->prepare($sql);
        $stmt->execute(['user_id' => $user_id, 'title' => $title, 'date' => $date, 'subject' => $subject]);
        echo json_encode(['ok' => true, 'message' => 'Deadline added.', 'id' => $pdo->lastInsertId()]);
    } elseif ($method === 'DELETE') {
        if (empty($id)) { 
            http_response_code(400); 
            echo json_encode(['ok' => false, 'error' => 'Missing ID.']); 
            return; 
        }
        $sql = "DELETE FROM deadlines WHERE id = :id AND user_id = :user_id";
        $stmt = $pdo->prepare($sql);
        $stmt->execute(['id' => $id, 'user_id' => $user_id]);
        if ($stmt->rowCount() === 0) { 
            http_response_code(404); 
            echo json_encode(['ok' => false, 'error' => 'Deadline not found.']); 
            return; 
        }
        echo json_encode(['ok' => true, 'message' => 'Deadline deleted.']);
    } else {
        http_response_code(405); 
        echo json_encode(['ok' => false, 'error' => 'Method not supported']);
    }
} catch (PDOException $e) {
    http_response_code(500); 
    echo json_encode(['ok' => false, 'error' => 'Database error', 'details' => $e->getMessage()]);
}
?>