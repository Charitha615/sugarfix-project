<?php
include 'config.php';

class Product {
    private $conn;
    private $table = "products";

    public function __construct($db) {
        $this->conn = $db;
    }

    public function getAllProducts() {
        try {
            $query = "SELECT p.*, c.name as category_name 
                     FROM " . $this->table . " p 
                     LEFT JOIN categories c ON p.category_id = c.id 
                     WHERE p.is_available = 1 
                     ORDER BY p.created_at DESC";
            $stmt = $this->conn->prepare($query);
            $stmt->execute();
            $products = $stmt->fetchAll(PDO::FETCH_ASSOC);
            sendResponse(true, "Products retrieved successfully", $products);
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }

    public function getProduct($id) {
        try {
            $query = "SELECT p.*, c.name as category_name 
                     FROM " . $this->table . " p 
                     LEFT JOIN categories c ON p.category_id = c.id 
                     WHERE p.id = ? AND p.is_available = 1";
            $stmt = $this->conn->prepare($query);
            $stmt->execute([$id]);
            $product = $stmt->fetch(PDO::FETCH_ASSOC);
            
            if ($product) {
                sendResponse(true, "Product retrieved successfully", $product);
            } else {
                sendResponse(false, "Product not found");
            }
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }

    public function getProductsByCategory($category_id) {
        try {
            $query = "SELECT p.*, c.name as category_name 
                     FROM " . $this->table . " p 
                     LEFT JOIN categories c ON p.category_id = c.id 
                     WHERE p.category_id = ? AND p.is_available = 1 
                     ORDER BY p.name";
            $stmt = $this->conn->prepare($query);
            $stmt->execute([$category_id]);
            $products = $stmt->fetchAll(PDO::FETCH_ASSOC);
            sendResponse(true, "Products retrieved successfully", $products);
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }
}

// Handle requests
$database = new Database();
$db = $database->getConnection();
$product = new Product($db);

$method = $_SERVER['REQUEST_METHOD'];

if ($method == 'GET') {
    $action = $_GET['action'] ?? '';
    $id = $_GET['id'] ?? '';
    $category_id = $_GET['category_id'] ?? '';
    
  if ($action == 'get_all' || $action == 'view_all') {
    $product->getAllProducts();
} elseif (($action == 'get_product' || $action == 'view') && $id) {
    $product->getProduct($id);
} elseif (($action == 'by_category' || $action == 'view_category') && $category_id) {
    $product->getProductsByCategory($category_id);
} else {
        sendResponse(false, "Invalid action or missing parameters");
    }
}
?>