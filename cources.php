<?php
// api/courses.php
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
            $sql = "SELECT id, name, instructor, start_date, end_date FROM courses WHERE user_id = :user_id ORDER BY name ASC";
            $stmt = $pdo->prepare($sql);
            $stmt->execute(['user_id' => $user_id]);
            echo json_encode(['ok' => true, 'courses' => $stmt->fetchAll()]);
            break;

        case 'POST':
            $name = $input['name'] ?? null;
            $instructor = $input['instructor'] ?? null;
            $start_date = $input['start_date'] ?? null;
            $end_date = $input['end_date'] ?? null;

            if (empty($name)) {
                http_response_code(400);
                echo json_encode(['ok' => false, 'error' => 'Course name is required.']);
                return;
            }

            $sql = "INSERT INTO courses (user_id, name, instructor, start_date, end_date) VALUES (:user_id, :name, :instructor, :start_date, :end_date)";
            $stmt = $pdo->prepare($sql);
            $stmt->execute(['user_id' => $user_id, 'name' => $name, 'instructor' => $instructor, 'start_date' => $start_date, 'end_date' => $end_date]);
            echo json_encode(['ok' => true, 'message' => 'Course added.', 'id' => $pdo->lastInsertId()]);
            break;

        case 'PUT':
            if (empty($id)) {
                http_response_code(400);
                echo json_encode(['ok' => false, 'error' => 'Missing ID.']);
                return;
            }

            $name = $input['name'] ?? null;
            $instructor = $input['instructor'] ?? null;
            $start_date = $input['start_date'] ?? null;
            $end_date = $input['end_date'] ?? null;

            if (empty($name)) {
                 http_response_code(400);
                echo json_encode(['ok' => false, 'error' => 'Course name is required for update.']);
                return;
            }

            $sql = "UPDATE courses SET name = :name, instructor = :instructor, start_date = :start_date, end_date = :end_date WHERE id = :id AND user_id = :user_id";
            $stmt = $pdo->prepare($sql);
            $stmt->execute(['name' => $name, 'instructor' => $instructor, 'start_date' => $start_date, 'end_date' => $end_date, 'id' => $id, 'user_id' => $user_id]);

            if ($stmt->rowCount() === 0) {
                http_response_code(404);
                echo json_encode(['ok' => false, 'error' => 'Course not found or not owned by user.']);
                return;
            }
            echo json_encode(['ok' => true, 'message' => 'Course updated.']);
            break;

        case 'DELETE':
            if (empty($id)) {
                http_response_code(400);
                echo json_encode(['ok' => false, 'error' => 'Missing ID.']);
                return;
            }
            $sql = "DELETE FROM courses WHERE id = :id AND user_id = :user_id";
            $stmt = $pdo->prepare($sql);
            $stmt->execute(['id' => $id, 'user_id' => $user_id]);
            if ($stmt->rowCount() === 0) {
                http_response_code(404);
                echo json_encode(['ok' => false, 'error' => 'Course not found.']);
                return;
            }
            echo json_encode(['ok' => true, 'message' => 'Course deleted.']);
            break;

        default:
            http_response_code(405);
            echo json_encode(['ok' => false, 'error' => 'Method not allowed.']);
            break;
    }
} catch (\PDOException $e) {
    http_response_code(500);
    error_log("Courses API Error: " . $e->getMessage());
    echo json_encode(['ok' => false, 'error' => 'Database operation failed.']);
}
?>