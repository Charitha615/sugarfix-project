<?php
include 'config.php';

// Create FAQ table (add this to your database.sql)
/*
CREATE TABLE faqs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    category VARCHAR(100),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE contact_messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL,
    subject VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    status ENUM('new', 'read', 'replied') DEFAULT 'new',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
*/

class Contact {
    private $conn;

    public function __construct($db) {
        $this->conn = $db;
    }

    public function getFAQs() {
        try {
            $query = "SELECT * FROM faqs WHERE is_active = 1 ORDER BY category, id";
            $stmt = $this->conn->prepare($query);
            $stmt->execute();
            $faqs = $stmt->fetchAll(PDO::FETCH_ASSOC);
            sendResponse(true, "FAQs retrieved successfully", $faqs);
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }

    public function submitContact($data) {
        try {
            $query = "INSERT INTO contact_messages (name, email, subject, message) VALUES (?, ?, ?, ?)";
            $stmt = $this->conn->prepare($query);
            $stmt->execute([
                $data['name'],
                $data['email'],
                $data['subject'],
                $data['message']
            ]);

            sendResponse(true, "Message submitted successfully. We'll get back to you soon!");
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }

    // Admin functions for FAQ management
    public function addFAQ($data) {
        try {
            $query = "INSERT INTO faqs (question, answer, category) VALUES (?, ?, ?)";
            $stmt = $this->conn->prepare($query);
            $stmt->execute([
                $data['question'],
                $data['answer'],
                $data['category'] ?? 'General'
            ]);

            sendResponse(true, "FAQ added successfully");
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }

    public function getContactMessages($status = '') {
        try {
            $query = "SELECT * FROM contact_messages";
            $params = [];
            
            if (!empty($status)) {
                $query .= " WHERE status = ?";
                $params[] = $status;
            }
            
            $query .= " ORDER BY created_at DESC";
            
            $stmt = $this->conn->prepare($query);
            $stmt->execute($params);
            $messages = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            sendResponse(true, "Contact messages retrieved successfully", $messages);
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }
}

// Handle requests
$database = new Database();
$db = $database->getConnection();
$contact = new Contact($db);

$method = $_SERVER['REQUEST_METHOD'];
$input = json_decode(file_get_contents('php://input'), true);

if ($method == 'GET') {
    $action = $_GET['action'] ?? '';
    
    if ($action == 'faqs') {
        $contact->getFAQs();
    } elseif ($action == 'contact_messages') {
        $status = $_GET['status'] ?? '';
        $contact->getContactMessages($status);
    } else {
        sendResponse(false, "Invalid action");
    }
} elseif ($method == 'POST') {
    $action = $_GET['action'] ?? '';
    
    if ($action == 'submit_contact') {
        $contact->submitContact($input);
    } elseif ($action == 'add_faq') {
        $contact->addFAQ($input);
    } else {
        sendResponse(false, "Invalid action");
    }
}
?>