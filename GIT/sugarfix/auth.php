<?php
include 'config.php';

class Auth {
    private $conn;
    private $table = "users";

    public function __construct($db) {
        $this->conn = $db;
    }

    public function register($data) {
        try {
            $username = $data['username'];
            $email = $data['email'];
            $password = $data['password'];
            $full_name = $data['full_name'];
            $phone = $data['phone'] ?? '';
            $address = $data['address'] ?? '';

            // Check if user exists
            $query = "SELECT id FROM " . $this->table . " WHERE username = ? OR email = ?";
            $stmt = $this->conn->prepare($query);
            $stmt->execute([$username, $email]);

            if ($stmt->rowCount() > 0) {
                sendResponse(false, "Username or email already exists");
            }

            // Hash password and insert
            $hashed_password = password_hash($password, PASSWORD_DEFAULT);
            $query = "INSERT INTO " . $this->table . " 
                     (username, email, password, full_name, phone, address) 
                     VALUES (?, ?, ?, ?, ?, ?)";
            
            $stmt = $this->conn->prepare($query);
            if ($stmt->execute([$username, $email, $hashed_password, $full_name, $phone, $address])) {
                sendResponse(true, "User registered successfully", [
                    'user_id' => $this->conn->lastInsertId(),
                    'username' => $username,
                    'email' => $email,
                    'full_name' => $full_name
                ]);
            }
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }

    public function login($data) {
        try {
            $username = $data['username'];
            $password = $data['password'];

            $query = "SELECT id, username, email, password, full_name, phone, address, user_type 
                     FROM " . $this->table . " WHERE username = ? OR email = ?";
            $stmt = $this->conn->prepare($query);
            $stmt->execute([$username, $username]);
            $user = $stmt->fetch(PDO::FETCH_ASSOC);

            if ($user && password_verify($password, $user['password'])) {
                unset($user['password']); // Remove password from response
                sendResponse(true, "Login successful", $user);
            } else {
                sendResponse(false, "Invalid username or password");
            }
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }
}

// Handle requests
$database = new Database();
$db = $database->getConnection();
$auth = new Auth($db);

$method = $_SERVER['REQUEST_METHOD'];
$input = json_decode(file_get_contents('php://input'), true);

if ($method == 'POST') {
    $action = $_GET['action'] ?? '';
    
    if ($action == 'register') {
        $auth->register($input);
    } elseif ($action == 'login') {
        $auth->login($input);
    } else {
        sendResponse(false, "Invalid action");
    }
}
?>