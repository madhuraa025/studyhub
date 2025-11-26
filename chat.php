<?php
// api/chat.php - Gemini AI Integration for StudyHub
require_once '../config.php';
set_api_headers();

// This endpoint does not require database connection, but requires user session check.
$user_id = get_current_user_id(); // Ensures the user is logged in.

$input = json_input();
$method = $_SERVER['REQUEST_METHOD'];

if ($method !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'Method not allowed.']);
    exit;
}

$user_message = $input['message'] ?? null;
$history_raw = $input['history'] ?? [];

if (empty($user_message)) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'Message is required.']);
    exit;
}

// --- Prepare Chat History for Gemini API ---
$contents = [];
// Convert JS history format ({role: 'user/assistant', content: 'text'})
// to Gemini API format ({role: 'user/model', parts: [{text: 'text'}]})
foreach ($history_raw as $entry) {
    // Skip the latest user message as it will be added below
    if ($entry['content'] === $user_message && $entry['role'] === 'user') continue;
    
    $role = ($entry['role'] === 'user') ? 'user' : 'model';
    $contents[] = [
        'role' => $role,
        'parts' => [['text' => $entry['content']]]
    ];
}

// Add the latest user message
$contents[] = [
    'role' => 'user',
    'parts' => [['text' => $user_message]]
];


// --- Gemini API Configuration ---
$system_instruction = "You are StudyHub AI, a friendly, concise, and highly knowledgeable academic tutor and study companion. Your primary goal is to help students understand complex topics, solve problems, and summarize information. Keep your answers brief and directly related to the study topic. Use Google Search grounding to provide accurate and up-to-date information.";
$api_key = ""; // Canvas will provide this key at runtime
$api_url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key={$api_key}";

$payload = [
    'contents' => $contents,
    'tools' => [['google_search' => new stdClass()]], // Enable search grounding
    'systemInstruction' => ['parts' => [['text' => $system_instruction]]],
];

// --- API Call with Exponential Backoff ---
$max_retries = 3;
$retry_delay = 1;
$response_data = null;

for ($i = 0; $i < $max_retries; $i++) {
    $ch = curl_init($api_url);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_POST, true);
    curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload));
    curl_setopt($ch, CURLOPT_HTTPHEADER, [
        'Content-Type: application/json'
    ]);

    $response = curl_exec($ch);
    $http_code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($http_code === 200) {
        $response_data = json_decode($response, true);
        break; 
    }

    // Exponential backoff
    if ($i < $max_retries - 1) {
        sleep($retry_delay);
        $retry_delay *= 2;
    }
}


// --- Process Response ---
if ($response_data && isset($response_data['candidates'][0]['content']['parts'][0]['text'])) {
    $reply_text = $response_data['candidates'][0]['content']['parts'][0]['text'];
    
    // Extract sources if available
    $sources = [];
    $grounding_metadata = $response_data['candidates'][0]['groundingMetadata'] ?? null;
    if (isset($grounding_metadata['groundingAttributions'])) {
        foreach ($grounding_metadata['groundingAttributions'] as $attr) {
            if (isset($attr['web']['uri']) && isset($attr['web']['title'])) {
                $sources[] = [
                    'uri' => $attr['web']['uri'],
                    'title' => $attr['web']['title']
                ];
            }
        }
    }

    // Append sources to the reply text in a markdown-friendly format
    if (!empty($sources)) {
        $reply_text .= "\n\n**Sources:**\n";
        foreach (array_slice($sources, 0, 3) as $source) { // Limit to 3 sources
            $reply_text .= "- [{$source['title']}]({$source['uri']})\n";
        }
    }

    echo json_encode(['ok' => true, 'reply' => $reply_text]);
} else {
    // Handle API failure or unexpected response structure
    http_response_code(500);
    $error = $response_data['error']['message'] ?? 'Failed to get a response from the AI model.';
    error_log("Gemini API Error: " . $error);
    echo json_encode(['ok' => false, 'error' => 'AI generation failed. Please try again.']);
}