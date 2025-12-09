<?php
include 'config.php';

class Cart {
    private $conn;
    private $table = "cart";

    public function __construct($db) {
        $this->conn = $db;
    }

    public function addToCart($user_id, $product_id, $quantity = 1) {
        try {
            // Check if item already in cart
            $query = "SELECT id, quantity FROM " . $this->table . " 
                     WHERE user_id = ? AND product_id = ?";
            $stmt = $this->conn->prepare($query);
            $stmt->execute([$user_id, $product_id]);
            $existing = $stmt->fetch(PDO::FETCH_ASSOC);

            if ($existing) {
                // Update quantity
                $new_quantity = $existing['quantity'] + $quantity;
                $query = "UPDATE " . $this->table . " SET quantity = ? WHERE id = ?";
                $stmt = $this->conn->prepare($query);
                $stmt->execute([$new_quantity, $existing['id']]);
            } else {
                // Add new item
                $query = "INSERT INTO " . $this->table . " (user_id, product_id, quantity) VALUES (?, ?, ?)";
                $stmt = $this->conn->prepare($query);
                $stmt->execute([$user_id, $product_id, $quantity]);
            }
            sendResponse(true, "Product added to cart successfully");
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }

    public function getCart($user_id) {
        try {
            $query = "SELECT c.*, p.name, p.price, (c.quantity * p.price) as total_price 
                     FROM " . $this->table . " c 
                     JOIN products p ON c.product_id = p.id 
                     WHERE c.user_id = ?";
            $stmt = $this->conn->prepare($query);
            $stmt->execute([$user_id]);
            $cart_items = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            // Return empty array if no items
            if (!$cart_items) {
                $cart_items = [];
            }
            
            sendResponse(true, "Cart retrieved successfully", $cart_items);
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }

    public function updateCart($user_id, $product_id, $quantity) {
        try {
            if ($quantity <= 0) {
                $this->removeFromCart($user_id, $product_id);
                return;
            }

            $query = "UPDATE " . $this->table . " SET quantity = ? 
                     WHERE user_id = ? AND product_id = ?";
            $stmt = $this->conn->prepare($query);
            $stmt->execute([$quantity, $user_id, $product_id]);
            sendResponse(true, "Cart updated successfully");
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }

    public function removeFromCart($user_id, $product_id) {
        try {
            $query = "DELETE FROM " . $this->table . " WHERE user_id = ? AND product_id = ?";
            $stmt = $this->conn->prepare($query);
            $stmt->execute([$user_id, $product_id]);
            sendResponse(true, "Product removed from cart");
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }

    public function clearCart($user_id) {
        try {
            $query = "DELETE FROM " . $this->table . " WHERE user_id = ?";
            $stmt = $this->conn->prepare($query);
            $stmt->execute([$user_id]);
            sendResponse(true, "Cart cleared successfully");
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
$cart = new Cart($db);

$method = $_SERVER['REQUEST_METHOD'];

if ($method == 'GET') {
    // Handle GET request for cart items
    $action = $_GET['action'] ?? '';
    $user_id = $_GET['user_id'] ?? '';
    
    if ($action == 'get' && $user_id) {
        $cart->getCart($user_id);
    } else {
        sendResponse(false, "Invalid action or missing parameters");
    }
} elseif ($method == 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    $action = $_GET['action'] ?? '';
    $user_id = $input['user_id'] ?? '';
    
    if ($action == 'add' && $user_id) {
        $cart->addToCart($user_id, $input['product_id'], $input['quantity'] ?? 1);
    } elseif ($action == 'update' && $user_id) {
        $cart->updateCart($user_id, $input['product_id'], $input['quantity']);
    } elseif ($action == 'remove' && $user_id) {
        $cart->removeFromCart($user_id, $input['product_id']);
    } elseif ($action == 'clear' && $user_id) {
        $cart->clearCart($user_id);
    } else {
        sendResponse(false, "Invalid action or missing parameters");
    }
} else {
    sendResponse(false, "Method not allowed");
}
?>