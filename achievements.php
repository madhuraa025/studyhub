<?php
// api/achievements.php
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
            // Retrieves all achievements earned by the user
            $sql = "SELECT id, name, description, earned_at FROM achievements WHERE user_id = :user_id ORDER BY earned_at DESC";
            $stmt = $pdo->prepare($sql);
            $stmt->execute(['user_id' => $user_id]);
            echo json_encode(['ok' => true, 'achievements' => $stmt->fetchAll()]);
            break;
            
        case 'POST':
            // Used to simulate or manually award an achievement
            $name = $input['name'] ?? null;
            $description = $input['description'] ?? '';

            if (empty($name)) {
                http_response_code(400);
                echo json_encode(['ok' => false, 'error' => 'Achievement name is required.']);
                return;
            }

            // Check if achievement already exists to prevent duplicates (optional logic)
            $check_sql = "SELECT id FROM achievements WHERE user_id = :user_id AND name = :name";
            $check_stmt = $pdo->prepare($check_sql);
            $check_stmt->execute(['user_id' => $user_id, 'name' => $name]);
            if ($check_stmt->rowCount() > 0) {
                 http_response_code(409); // Conflict
                 echo json_encode(['ok' => false, 'error' => 'Achievement already earned.']);
                 return;
            }

            $sql = "INSERT INTO achievements (user_id, name, description, earned_at) VALUES (:user_id, :name, :description, NOW())";
            $stmt = $pdo->prepare($sql);
            $stmt->execute(['user_id' => $user_id, 'name' => $name, 'description' => $description]);
            echo json_encode(['ok' => true, 'message' => 'Achievement earned.', 'id' => $pdo->lastInsertId()]);
            break;

        case 'DELETE':
             // Allows manual deletion of an achievement (e.g., for administrative or testing purposes)
            if (empty($id)) {
                http_response_code(400);
                echo json_encode(['ok' => false, 'error' => 'Missing ID.']);
                return;
            }
            $sql = "DELETE FROM achievements WHERE id = :id AND user_id = :user_id";
            $stmt = $pdo->prepare($sql);
            $stmt->execute(['id' => $id, 'user_id' => $user_id]);
            if ($stmt->rowCount() === 0) {
                http_response_code(404);
                echo json_encode(['ok' => false, 'error' => 'Achievement not found.']);
                return;
            }
            echo json_encode(['ok' => true, 'message' => 'Achievement deleted.']);
            break;
        
        case 'PUT':
            http_response_code(405); // Updates are generally not supported for earned achievements
            echo json_encode(['ok' => false, 'error' => 'Method not allowed for this resource.']);
            break;

        default:
            http_response_code(405);
            echo json_encode(['ok' => false, 'error' => 'Method not allowed.']);
            break;
    }
} catch (\PDOException $e) {
    http_response_code(500);
    error_log("Achievements API Error: " . $e->getMessage());
    echo json_encode(['ok' => false, 'error' => 'Database operation failed.']);
}
?>