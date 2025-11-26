<?php
// api/resources.php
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
            // Include course name for context
            $sql = "SELECT r.id, r.title, r.url, r.type, c.name AS course_name, r.course_id 
                    FROM resources r 
                    LEFT JOIN courses c ON r.course_id = c.id 
                    WHERE r.user_id = :user_id 
                    ORDER BY r.created_at DESC";
            $stmt = $pdo->prepare($sql);
            $stmt->execute(['user_id' => $user_id]);
            echo json_encode(['ok' => true, 'resources' => $stmt->fetchAll()]);
            break;

        case 'POST':
            $title = $input['title'] ?? null;
            $url = $input['url'] ?? null;
            $type = $input['type'] ?? 'link';
            $course_id = $input['course_id'] ?? null;

            if (empty($title) || empty($url)) {
                http_response_code(400);
                echo json_encode(['ok' => false, 'error' => 'Title and URL are required.']);
                return;
            }

            $sql = "INSERT INTO resources (user_id, title, url, type, course_id) VALUES (:user_id, :title, :url, :type, :course_id)";
            $stmt = $pdo->prepare($sql);
            $stmt->execute(['user_id' => $user_id, 'title' => $title, 'url' => $url, 'type' => $type, 'course_id' => $course_id]);
            echo json_encode(['ok' => true, 'message' => 'Resource saved.', 'id' => $pdo->lastInsertId()]);
            break;

        case 'PUT':
            if (empty($id)) {
                http_response_code(400);
                echo json_encode(['ok' => false, 'error' => 'Missing ID.']);
                return;
            }

            $title = $input['title'] ?? null;
            $url = $input['url'] ?? null;
            $type = $input['type'] ?? null;
            $course_id = $input['course_id'] ?? null;

            if (empty($title) || empty($url)) {
                http_response_code(400);
                echo json_encode(['ok' => false, 'error' => 'Title and URL are required for update.']);
                return;
            }

            $sql = "UPDATE resources SET title = :title, url = :url, type = :type, course_id = :course_id WHERE id = :id AND user_id = :user_id";
            $stmt = $pdo->prepare($sql);
            $stmt->execute([
                'title' => $title, 
                'url' => $url, 
                'type' => $type,
                'course_id' => $course_id,
                'id' => $id, 
                'user_id' => $user_id
            ]);

            if ($stmt->rowCount() === 0) {
                http_response_code(404);
                echo json_encode(['ok' => false, 'error' => 'Resource not found or not owned by user.']);
                return;
            }
            echo json_encode(['ok' => true, 'message' => 'Resource updated.']);
            break;

        case 'DELETE':
            if (empty($id)) {
                http_response_code(400);
                echo json_encode(['ok' => false, 'error' => 'Missing ID.']);
                return;
            }
            $sql = "DELETE FROM resources WHERE id = :id AND user_id = :user_id";
            $stmt = $pdo->prepare($sql);
            $stmt->execute(['id' => $id, 'user_id' => $user_id]);
            if ($stmt->rowCount() === 0) {
                http_response_code(404);
                echo json_encode(['ok' => false, 'error' => 'Resource not found.']);
                return;
            }
            echo json_encode(['ok' => true, 'message' => 'Resource deleted.']);
            break;

        default:
            http_response_code(405);
            echo json_encode(['ok' => false, 'error' => 'Method not allowed.']);
            break;
    }
} catch (\PDOException $e) {
    http_response_code(500);
    error_log("Resources API Error: " . $e->getMessage());
    echo json_encode(['ok' => false, 'error' => 'Database operation failed.']);
}
?>