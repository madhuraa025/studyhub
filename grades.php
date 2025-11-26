<?php
// api/grades.php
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
            // Include course name for easier display
            $sql = "SELECT g.id, g.assignment_name, g.score, g.total, g.weight, g.date_recorded, c.name AS course_name, g.course_id 
                    FROM grades g 
                    LEFT JOIN courses c ON g.course_id = c.id 
                    WHERE g.user_id = :user_id 
                    ORDER BY g.date_recorded DESC";
            $stmt = $pdo->prepare($sql);
            $stmt->execute(['user_id' => $user_id]);
            echo json_encode(['ok' => true, 'grades' => $stmt->fetchAll()]);
            break;

        case 'POST':
            $assignment_name = $input['assignment_name'] ?? null;
            $score = $input['score'] ?? null;
            $total = $input['total'] ?? null;
            $weight = $input['weight'] ?? 0;
            $course_id = $input['course_id'] ?? null; // Nullable

            if (empty($assignment_name) || !is_numeric($score) || !is_numeric($total)) {
                http_response_code(400);
                echo json_encode(['ok' => false, 'error' => 'Name, score, and total points are required.']);
                return;
            }

            $sql = "INSERT INTO grades (user_id, course_id, assignment_name, score, total, weight, date_recorded) 
                    VALUES (:user_id, :course_id, :assignment_name, :score, :total, :weight, NOW())";
            $stmt = $pdo->prepare($sql);
            $stmt->execute([
                'user_id' => $user_id, 
                'course_id' => $course_id, 
                'assignment_name' => $assignment_name, 
                'score' => $score, 
                'total' => $total,
                'weight' => $weight
            ]);
            echo json_encode(['ok' => true, 'message' => 'Grade recorded.', 'id' => $pdo->lastInsertId()]);
            break;

        case 'PUT':
            if (empty($id)) {
                http_response_code(400);
                echo json_encode(['ok' => false, 'error' => 'Missing ID.']);
                return;
            }

            $assignment_name = $input['assignment_name'] ?? null;
            $score = $input['score'] ?? null;
            $total = $input['total'] ?? null;
            $weight = $input['weight'] ?? 0;
            $course_id = $input['course_id'] ?? null;

            if (empty($assignment_name) || !is_numeric($score) || !is_numeric($total)) {
                 http_response_code(400);
                echo json_encode(['ok' => false, 'error' => 'Name, score, and total points are required for update.']);
                return;
            }

            $sql = "UPDATE grades SET assignment_name = :assignment_name, score = :score, total = :total, weight = :weight, course_id = :course_id WHERE id = :id AND user_id = :user_id";
            $stmt = $pdo->prepare($sql);
            $stmt->execute([
                'assignment_name' => $assignment_name, 
                'score' => $score, 
                'total' => $total, 
                'weight' => $weight,
                'course_id' => $course_id,
                'id' => $id, 
                'user_id' => $user_id
            ]);

            if ($stmt->rowCount() === 0) {
                http_response_code(404);
                echo json_encode(['ok' => false, 'error' => 'Grade not found or not owned by user.']);
                return;
            }
            echo json_encode(['ok' => true, 'message' => 'Grade updated.']);
            break;

        case 'DELETE':
            if (empty($id)) {
                http_response_code(400);
                echo json_encode(['ok' => false, 'error' => 'Missing ID.']);
                return;
            }
            $sql = "DELETE FROM grades WHERE id = :id AND user_id = :user_id";
            $stmt = $pdo->prepare($sql);
            $stmt->execute(['id' => $id, 'user_id' => $user_id]);
            if ($stmt->rowCount() === 0) {
                http_response_code(404);
                echo json_encode(['ok' => false, 'error' => 'Grade not found.']);
                return;
            }
            echo json_encode(['ok' => true, 'message' => 'Grade deleted.']);
            break;

        default:
            http_response_code(405);
            echo json_encode(['ok' => false, 'error' => 'Method not allowed.']);
            break;
    }
} catch (\PDOException $e) {
    http_response_code(500);
    error_log("Grades API Error: " . $e->getMessage());
    echo json_encode(['ok' => false, 'error' => 'Database operation failed.']);
}
?>