<?php
// api/auth.php
require_once '../config.php';

// CRITICAL: set_api_headers MUST be the very first header sent.
set_api_headers(); 

// After headers are set, session can be started.
if (session_status() == PHP_SESSION_NONE) {
    session_start();
}

$pdo = get_db_connection();
$input = json_input();
$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

// --- Core Functions ---

function handle_register($pdo, $input) {
    // Session is already started globally above.
    $name = $input['name'] ?? ''; $email = $input['email'] ?? ''; $password = $input['password'] ?? '';
    if (empty($name) || empty($email) || empty($password)) { http_response_code(400); echo json_encode(['ok' => false, 'error' => 'All fields required.']); return; }
    
    // Simple validation
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) { http_response_code(400); echo json_encode(['ok' => false, 'error' => 'Invalid email format.']); return; }
    if (strlen($password) < 6) { http_response_code(400); echo json_encode(['ok' => false, 'error' => 'Password must be at least 6 characters.']); return; }

    $password_hash = password_hash($password, PASSWORD_BCRYPT);
    try {
        $stmt = $pdo->prepare("INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)");
        $stmt->execute([$name, $email, $password_hash]);
        $user_id = $pdo->lastInsertId();
        
        $_SESSION['user_id'] = $user_id; // Auto-login
        
        echo json_encode(['ok' => true, 'message' => 'Registration successful.', 'user_id' => $user_id, 'name' => $name]);

    } catch (PDOException $e) { 
        // Check for MySQL Duplicate entry error code (23000 / 1062)
        if ($e->getCode() === '23000') {
            http_response_code(409); // Conflict
            echo json_encode(['ok' => false, 'error' => 'This email is already registered. Please try logging in.']);
        } else {
            error_log("Registration PDO Error: " . $e->getMessage());
            http_response_code(500); 
            echo json_encode(['ok' => false, 'error' => 'Internal server error during registration. Check server logs.']);
        }
    }
}


function handle_login($pdo, $input) {
    // Session is already started globally above.
    $email = $input['email'] ?? ''; $password = $input['password'] ?? '';
    if (empty($email) || empty($password)) { http_response_code(400); echo json_encode(['ok' => false, 'error' => 'Email and password required.']); return; }
    
    $stmt = $pdo->prepare("SELECT id, name, password_hash FROM users WHERE email = ?"); $stmt->execute([$email]);
    $user = $stmt->fetch();

    if ($user && password_verify($password, $user['password_hash'])) {
        $_SESSION['user_id'] = $user['id'];
        $pdo->prepare("UPDATE users SET last_login = NOW() WHERE id = ?")->execute([$user['id']]);
        echo json_encode(['ok' => true, 'user_id' => $user['id'], 'name' => $user['name'], 'message' => 'Login successful.']);
    } else {
        http_response_code(401);
        echo json_encode(['ok' => false, 'error' => 'Invalid email or password.']);
    }
}

// --- Routing ---
if ($method === 'POST') {
    if ($input['action'] === 'register') { handle_register($pdo, $input); }
    elseif ($input['action'] === 'login') { handle_login($pdo, $input); }
    else { http_response_code(400); echo json_encode(['ok' => false, 'error' => 'Invalid action']); }
} elseif ($action === 'logout') {
    session_destroy(); echo json_encode(['ok' => true, 'message' => 'Logged out.']);
} elseif ($action === 'check') {
    if (isset($_SESSION['user_id'])) {
        $stmt = $pdo->prepare("SELECT id, name FROM users WHERE id = ?");
        $stmt->execute([$_SESSION['user_id']]);
        $user = $stmt->fetch();
        if ($user) {
            echo json_encode(['ok' => true, 'is_authenticated' => true, 'user_id' => $user['id'], 'name' => $user['name']]);
        } else {
            session_destroy();
            echo json_encode(['ok' => true, 'is_authenticated' => false]);
        }
    } else {
        echo json_encode(['ok' => true, 'is_authenticated' => false]);
    }
} else {
    http_response_code(405); echo json_encode(['ok' => false, 'error' => 'Method not allowed']);
}
?>