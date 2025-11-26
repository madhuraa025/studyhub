<?php
// api/todos.php
require_once '../config.php';
set_api_headers();

$user_id = get_current_user_id();
$pdo = get_db_connection();
$method = $_SERVER['REQUEST_METHOD'];
$input = json_input();

try {
    switch ($method) {
        case 'GET':
            $filter = $_GET['filter'] ?? 'all';
            $sql = "SELECT id, text, priority, subject, completed, created_at, completed_at FROM todos WHERE user_id = :user_id";
            if ($filter === 'active') $sql .= " AND completed = 0";
            elseif ($filter === 'completed') $sql .= " AND completed = 1";
            $sql .= " ORDER BY created_at DESC";
            $stmt = $pdo->prepare($sql);
            $stmt->execute(['user_id' => $user_id]);
            echo json_encode(['ok' => true, 'todos' => $stmt->fetchAll()]);
            break;

        case 'POST':
            $text = $input['text'] ?? null; $priority = $input['priority'] ?? 'medium'; $subject = $input['subject'] ?? null;
            if (empty($text)) { http_response_code(400); echo json_encode(['ok' => false, 'error' => 'Task text is required.']); return; }
            $sql = "INSERT INTO todos (user_id, text, priority, subject) VALUES (:user_id, :text, :priority, :subject)";
            $stmt = $pdo->prepare($sql);
            $stmt->execute(['user_id' => $user_id, 'text' => $text, 'priority' => $priority, 'subject' => $subject]);
            echo json_encode(['ok' => true, 'message' => 'Todo added.', 'id' => $pdo->lastInsertId()]);
            break;

        case 'PUT':
            $id = $input['id'] ?? null; $completed = $input['completed'] ?? null;
            if (empty($id) || !isset($completed)) { http_response_code(400); echo json_encode(['ok' => false, 'error' => 'Missing ID or completion status.']); return; }
            $completed_at = $completed ? date('Y-m-d H:i:s') : null;
            $sql = "UPDATE todos SET completed = :completed, completed_at = :completed_at WHERE id = :id AND user_id = :user_id";
            $stmt = $pdo->prepare($sql);
            $stmt->execute(['completed' => (int)$completed, 'completed_at' => $completed_at, 'id' => $id, 'user_id' => $user_id]);
            if ($stmt->rowCount() === 0) { http_response_code(404); echo json_encode(['ok' => false, 'error' => 'Todo not found or not owned by user.']); return; }
            echo json_encode(['ok' => true, 'message' => 'Todo updated.']);
            break;
            
        case 'DELETE':
            $id = $input['id'] ?? null;
            if (empty($id)) { http_response_code(400); echo json_encode(['ok' => false, 'error' => 'Missing ID.']); return; }
            $sql = "DELETE FROM todos WHERE id = :id AND user_id = :user_id";
            $stmt = $pdo->prepare($sql);
            $stmt->execute(['id' => $id, 'user_id' => $user_id]);
            if ($stmt->rowCount() === 0) { http_response_code(404); echo json_encode(['ok' => false, 'error' => 'Todo not found or not owned by user.']); return; }
            echo json_encode(['ok' => true, 'message' => 'Todo deleted.']);
            break;
    }
} catch (PDOException $e) {
    http_response_code(500); echo json_encode(['ok' => false, 'error' => 'Database error', 'details' => $e->getMessage()]);
}
?>