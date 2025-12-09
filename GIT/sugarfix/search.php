<?php
include 'config.php';

class Search {
    private $conn;

    public function __construct($db) {
        $this->conn = $db;
    }

    public function searchProducts($keyword, $category_id = null, $min_price = null, $max_price = null) {
        try {
            $query = "SELECT p.*, c.name as category_name 
                     FROM products p 
                     LEFT JOIN categories c ON p.category_id = c.id 
                     WHERE p.is_available = 1 AND 
                     (p.name LIKE ? OR p.description LIKE ? OR p.ingredients LIKE ?)";
            
            $params = ["%$keyword%", "%$keyword%", "%$keyword%"];

            if ($category_id) {
                $query .= " AND p.category_id = ?";
                $params[] = $category_id;
            }

            if ($min_price !== null) {
                $query .= " AND p.price >= ?";
                $params[] = $min_price;
            }

            if ($max_price !== null) {
                $query .= " AND p.price <= ?";
                $params[] = $max_price;
            }

            $query .= " ORDER BY p.name";

            $stmt = $this->conn->prepare($query);
            $stmt->execute($params);
            $products = $stmt->fetchAll(PDO::FETCH_ASSOC);

            sendResponse(true, "Search completed", [
                'keyword' => $keyword,
                'results_count' => count($products),
                'products' => $products
            ]);
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }

    public function getPopularProducts($limit = 8) {
        try {
            // Fixed query - ensure $limit is cast to integer
            $query = "SELECT p.*, c.name as category_name
                     FROM products p 
                     LEFT JOIN categories c ON p.category_id = c.id
                     WHERE p.is_available = 1
                     ORDER BY p.created_at DESC
                     LIMIT ?";
            
            $stmt = $this->conn->prepare($query);
            // Cast limit to integer to avoid SQL syntax error
            $stmt->bindValue(1, (int)$limit, PDO::PARAM_INT);
            $stmt->execute();
            $products = $stmt->fetchAll(PDO::FETCH_ASSOC);

            sendResponse(true, "Popular products retrieved", $products);
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }
}

// Handle requests
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

$database = new Database();
$db = $database->getConnection();
$search = new Search($db);

$method = $_SERVER['REQUEST_METHOD'];

if ($method == 'GET') {
    $action = $_GET['action'] ?? '';
    $keyword = $_GET['keyword'] ?? '';
    $category_id = $_GET['category_id'] ?? null;
    $min_price = $_GET['min_price'] ?? null;
    $max_price = $_GET['max_price'] ?? null;
    $limit = $_GET['limit'] ?? 8;
    
    if ($action == 'search' && $keyword) {
        $search->searchProducts($keyword, $category_id, $min_price, $max_price);
    } elseif ($action == 'popular') {
        // Ensure limit is properly cast to integer
        $search->getPopularProducts((int)$limit);
    } else {
        sendResponse(false, "Invalid action or missing parameters");
    }
}
?>