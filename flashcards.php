<?php
// api/flashcards.php
require_once '../config.php';
set_api_headers();

$user_id = get_current_user_id();
$pdo = get_db_connection();
$method = $_SERVER['REQUEST_METHOD'];
$input = json_input();
$action = $_GET['action'] ?? $input['action'] ?? null;

try {
    if ($method === 'GET') {
        // Fetch all decks belonging to the user
        $sql = "SELECT id, name AS title, subject FROM flashcard_decks WHERE user_id = :user_id ORDER BY created_at DESC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute(['user_id' => $user_id]);
        $decks = $stmt->fetchAll();

        // Attach cards to each deck
        foreach ($decks as &$deck) {
            $card_sql = "SELECT id, front, back, mastered, reviews FROM flashcards WHERE deck_id = :deck_id";
            $card_stmt = $pdo->prepare($card_sql);
            $card_stmt->execute(['deck_id' => $deck['id']]);
            $deck['cards'] = $card_stmt->fetchAll();
        }
        unset($deck); // Break the reference

        echo json_encode(['ok' => true, 'decks' => $decks]);
    } elseif ($method === 'POST') {
        if ($action === 'deck') {
            $title = $input['title'] ?? null; $subject = $input['subject'] ?? null;
            if (empty($title)) { http_response_code(400); echo json_encode(['ok' => false, 'error' => 'Deck title required.']); return; }
            $sql = "INSERT INTO flashcard_decks (user_id, name, subject) VALUES (:user_id, :name, :subject)";
            $stmt = $pdo->prepare($sql);
            $stmt->execute(['user_id' => $user_id, 'name' => $title, 'subject' => $subject]);
            echo json_encode(['ok' => true, 'message' => 'Deck created.', 'id' => $pdo->lastInsertId()]);
        } elseif ($action === 'card') {
            $deck_id = $input['deck_id'] ?? null; $front = $input['front'] ?? null; $back = $input['back'] ?? null;
            if (empty($deck_id) || empty($front) || empty($back)) { http_response_code(400); echo json_encode(['ok' => false, 'error' => 'Deck ID, front, and back required.']); return; }
            $sql = "INSERT INTO flashcards (deck_id, front, back) VALUES (:deck_id, :front, :back)";
            $stmt = $pdo->prepare($sql);
            $stmt->execute(['deck_id' => $deck_id, 'front' => $front, 'back' => $back]);
            echo json_encode(['ok' => true, 'message' => 'Card added.', 'id' => $pdo->lastInsertId()]);
        } else {
            http_response_code(400); echo json_encode(['ok' => false, 'error' => 'Invalid action for POST.']);
        }
    } elseif ($method === 'PUT' && $action === 'card_review') {
        $card_id = $input['card_id'] ?? null; $mastered = $input['mastered'] ?? null;
        if (empty($card_id) || !isset($mastered)) { http_response_code(400); echo json_encode(['ok' => false, 'error' => 'Missing card ID or status.']); return; }
        
        $sql = "UPDATE flashcards SET mastered = :mastered, reviews = reviews + 1 WHERE id = :id AND deck_id IN (SELECT id FROM flashcard_decks WHERE user_id = :user_id)";
        $stmt = $pdo->prepare($sql);
        $stmt->execute(['mastered' => (int)$mastered, 'id' => $card_id, 'user_id' => $user_id]);
        if ($stmt->rowCount() === 0) { http_response_code(404); echo json_encode(['ok' => false, 'error' => 'Card not found or not owned by user.']); return; }
        echo json_encode(['ok' => true, 'message' => 'Card reviewed.']);

    } elseif ($method === 'DELETE' && $action === 'deck') {
        $deck_id = $input['id'] ?? null;
        if (empty($deck_id)) { http_response_code(400); echo json_encode(['ok' => false, 'error' => 'Missing ID.']); return; }
        $sql = "DELETE FROM flashcard_decks WHERE id = :id AND user_id = :user_id";
        $stmt = $pdo->prepare($sql);
        $stmt->execute(['id' => $deck_id, 'user_id' => $user_id]);
        if ($stmt->rowCount() === 0) { http_response_code(404); echo json_encode(['ok' => false, 'error' => 'Deck not found.']); return; }
        echo json_encode(['ok' => true, 'message' => 'Deck deleted.']);
    } else {
        http_response_code(405); echo json_encode(['ok' => false, 'error' => 'Method or action not supported']);
    }
} catch (PDOException $e) {
    http_response_code(500); echo json_encode(['ok' => false, 'error' => 'Database error', 'details' => $e->getMessage()]);
}
?>
