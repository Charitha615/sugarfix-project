<?php
include 'config.php';

class Category {
    private $conn;
    private $table = "categories";

    public function __construct($db) {
        $this->conn = $db;
    }

    public function getAllCategories() {
        try {
            $query = "SELECT * FROM " . $this->table . " ORDER BY name";
            $stmt = $this->conn->prepare($query);
            $stmt->execute();
            $categories = $stmt->fetchAll(PDO::FETCH_ASSOC);
            sendResponse(true, "Categories retrieved successfully", $categories);
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }
}

// Handle requests
$database = new Database();
$db = $database->getConnection();
$category = new Category($db);

if ($_SERVER['REQUEST_METHOD'] == 'GET') {
    $category->getAllCategories();
}
?>