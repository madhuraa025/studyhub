<?php
// api/notes.php
require_once '../config.php';
set_api_headers();

$user_id = get_current_user_id();
$pdo = get_db_connection();
$method = $_SERVER['REQUEST_METHOD'];
$input = json_input();
$id = $_GET['id'] ?? ($input['id'] ?? null);

try {
    if ($method === 'GET') {
        $sql = "SELECT id, title, content, updated_at FROM notes WHERE user_id = :user_id ORDER BY updated_at DESC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute(['user_id' => $user_id]);
        echo json_encode(['ok' => true, 'notes' => $stmt->fetchAll()]);
    } elseif ($method === 'POST') {
        $title = $input['title'] ?? 'New Note'; $content = $input['content'] ?? '';
        $sql = "INSERT INTO notes (user_id, title, content) VALUES (:user_id, :title, :content)";
        $stmt = $pdo->prepare($sql);
        $stmt->execute(['user_id' => $user_id, 'title' => $title, 'content' => $content]);
        echo json_encode(['ok' => true, 'message' => 'Note created.', 'id' => $pdo->lastInsertId()]);
    } elseif ($method === 'PUT') {
        if (empty($id)) { http_response_code(400); echo json_encode(['ok' => false, 'error' => 'Missing ID.']); return; }
        $title = $input['title'] ?? null; $content = $input['content'] ?? null;

        $sql = "UPDATE notes SET title = :title, content = :content WHERE id = :id AND user_id = :user_id";
        $stmt = $pdo->prepare($sql);
        $stmt->execute(['title' => $title, 'content' => $content, 'id' => $id, 'user_id' => $user_id]);
        if ($stmt->rowCount() === 0) { http_response_code(404); echo json_encode(['ok' => false, 'error' => 'Note not found.']); return; }
        echo json_encode(['ok' => true, 'message' => 'Note updated.']);
    } elseif ($method === 'DELETE') {
        if (empty($id)) { http_response_code(400); echo json_encode(['ok' => false, 'error' => 'Missing ID.']); return; }
        $sql = "DELETE FROM notes WHERE id = :id AND user_id = :user_id";
        $stmt = $pdo->prepare($sql);
        $stmt->execute(['id' => $id, 'user_id' => $user_id]);
        if ($stmt->rowCount() === 0) { http_response_code(404); echo json_encode(['ok' => false, 'error' => 'Note not found.']); return; }
        echo json_encode(['ok' => true, 'message' => 'Note deleted.']);
    } else {
        http_response_code(405); echo json_encode(['ok' => false, 'error' => 'Method not supported']);
    }
} catch (PDOException $e) {
    http_response_code(500); echo json_encode(['ok' => false, 'error' => 'Database error', 'details' => $e->getMessage()]);
}
?>