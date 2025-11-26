<?php
// api/goals.php
require_once '../config.php';
set_api_headers();

$user_id = get_current_user_id();
$pdo = get_db_connection();
$method = $_SERVER['REQUEST_METHOD'];
$input = json_input();
$id = $_GET['id'] ?? ($input['id'] ?? null);

try {
    switch ($method) {
        case 'GET':
            $sql = "SELECT id, title, description, target_date, completed, completed_at FROM goals WHERE user_id = :user_id ORDER BY target_date ASC";
            $stmt = $pdo->prepare($sql);
            $stmt->execute(['user_id' => $user_id]);
            echo json_encode(['ok' => true, 'goals' => $stmt->fetchAll()]);
            break;

        case 'POST':
            $title = $input['title'] ?? null;
            $description = $input['description'] ?? '';
            $target_date = $input['target_date'] ?? null;

            if (empty($title) || empty($target_date)) {
                http_response_code(400);
                echo json_encode(['ok' => false, 'error' => 'Title and target date required.']);
                return;
            }

            $sql = "INSERT INTO goals (user_id, title, description, target_date) VALUES (:user_id, :title, :description, :target_date)";
            $stmt = $pdo->prepare($sql);
            $stmt->execute(['user_id' => $user_id, 'title' => $title, 'description' => $description, 'target_date' => $target_date]);
            echo json_encode(['ok' => true, 'message' => 'Goal created.', 'id' => $pdo->lastInsertId()]);
            break;

        case 'PUT':
            if (empty($id)) {
                http_response_code(400);
                echo json_encode(['ok' => false, 'error' => 'Missing ID.']);
                return;
            }

            $title = $input['title'] ?? null;
            $description = $input['description'] ?? null;
            $target_date = $input['target_date'] ?? null;
            $completed = $input['completed'] ?? null;
            $completed_at = ($completed === true) ? date('Y-m-d H:i:s') : null;

            $sql = "UPDATE goals SET title = :title, description = :description, target_date = :target_date, completed = :completed, completed_at = :completed_at WHERE id = :id AND user_id = :user_id";
            $stmt = $pdo->prepare($sql);
            $stmt->execute([
                'title' => $title, 
                'description' => $description, 
                'target_date' => $target_date, 
                'completed' => (int)$completed, 
                'completed_at' => $completed_at,
                'id' => $id, 
                'user_id' => $user_id
            ]);

            if ($stmt->rowCount() === 0) {
                http_response_code(404);
                echo json_encode(['ok' => false, 'error' => 'Goal not found or not owned by user.']);
                return;
            }
            echo json_encode(['ok' => true, 'message' => 'Goal updated.']);
            break;

        case 'DELETE':
            if (empty($id)) {
                http_response_code(400);
                echo json_encode(['ok' => false, 'error' => 'Missing ID.']);
                return;
            }
            $sql = "DELETE FROM goals WHERE id = :id AND user_id = :user_id";
            $stmt = $pdo->prepare($sql);
            $stmt->execute(['id' => $id, 'user_id' => $user_id]);
            if ($stmt->rowCount() === 0) {
                http_response_code(404);
                echo json_encode(['ok' => false, 'error' => 'Goal not found.']);
                return;
            }
            echo json_encode(['ok' => true, 'message' => 'Goal deleted.']);
            break;

        default:
            http_response_code(405);
            echo json_encode(['ok' => false, 'error' => 'Method not allowed.']);
            break;
    }
} catch (\PDOException $e) {
    http_response_code(500);
    error_log("Goals API Error: " . $e->getMessage());
    echo json_encode(['ok' => false, 'error' => 'Database operation failed.']);
}
?>