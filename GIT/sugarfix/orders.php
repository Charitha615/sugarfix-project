<?php
include 'config.php';

class Order {
    private $conn;
    private $table = "orders";

    public function __construct($db) {
        $this->conn = $db;
    }

    public function createOrder($data) {
        try {
            $user_id = $data['user_id'];
            $delivery_address = $data['delivery_address'];
            $customer_notes = $data['customer_notes'] ?? '';
            
            // Start transaction
            $this->conn->beginTransaction();

            // Get cart items and calculate total
            $cart_query = "SELECT c.product_id, c.quantity, p.price, p.name 
                          FROM cart c 
                          JOIN products p ON c.product_id = p.id 
                          WHERE c.user_id = ?";
            $cart_stmt = $this->conn->prepare($cart_query);
            $cart_stmt->execute([$user_id]);
            $cart_items = $cart_stmt->fetchAll(PDO::FETCH_ASSOC);

            if (empty($cart_items)) {
                throw new Exception("Cart is empty");
            }

            $total_amount = 0;
            foreach ($cart_items as $item) {
                $total_amount += $item['price'] * $item['quantity'];
            }

            // Create order
            $order_query = "INSERT INTO " . $this->table . " 
                           (user_id, total_amount, delivery_address, customer_notes) 
                           VALUES (?, ?, ?, ?)";
            $order_stmt = $this->conn->prepare($order_query);
            $order_stmt->execute([$user_id, $total_amount, $delivery_address, $customer_notes]);
            $order_id = $this->conn->lastInsertId();

            // Create order items
            $order_items_query = "INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)";
            $order_items_stmt = $this->conn->prepare($order_items_query);

            foreach ($cart_items as $item) {
                $order_items_stmt->execute([$order_id, $item['product_id'], $item['quantity'], $item['price']]);
            }

            // Clear cart
            $clear_cart_query = "DELETE FROM cart WHERE user_id = ?";
            $clear_cart_stmt = $this->conn->prepare($clear_cart_query);
            $clear_cart_stmt->execute([$user_id]);

            $this->conn->commit();
            
            sendResponse(true, "Order created successfully", [
                'order_id' => $order_id,
                'total_amount' => $total_amount,
                'items_count' => count($cart_items)
            ]);

        } catch (Exception $e) {
            $this->conn->rollBack();
            sendResponse(false, "Error creating order: " . $e->getMessage());
        }
    }

    public function getUserOrders($user_id) {
        try {
            $query = "SELECT o.*, 
                     COUNT(oi.id) as items_count,
                     GROUP_CONCAT(p.name SEPARATOR ', ') as product_names
                     FROM " . $this->table . " o 
                     LEFT JOIN order_items oi ON o.id = oi.order_id
                     LEFT JOIN products p ON oi.product_id = p.id
                     WHERE o.user_id = ? 
                     GROUP BY o.id 
                     ORDER BY o.order_date DESC";
            $stmt = $this->conn->prepare($query);
            $stmt->execute([$user_id]);
            $orders = $stmt->fetchAll(PDO::FETCH_ASSOC);
            sendResponse(true, "Orders retrieved successfully", $orders);
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }

    public function getOrderDetails($order_id, $user_id = null) {
        try {
            // Get order basic info
            $order_query = "SELECT o.* FROM " . $this->table . " o WHERE o.id = ?";
            $params = [$order_id];
            
            if ($user_id) {
                $order_query .= " AND o.user_id = ?";
                $params[] = $user_id;
            }
            
            $order_stmt = $this->conn->prepare($order_query);
            $order_stmt->execute($params);
            $order = $order_stmt->fetch(PDO::FETCH_ASSOC);

            if (!$order) {
                sendResponse(false, "Order not found");
                return;
            }

            // Get order items
            $items_query = "SELECT oi.*, p.name, p.image_url 
                           FROM order_items oi 
                           JOIN products p ON oi.product_id = p.id 
                           WHERE oi.order_id = ?";
            $items_stmt = $this->conn->prepare($items_query);
            $items_stmt->execute([$order_id]);
            $order_items = $items_stmt->fetchAll(PDO::FETCH_ASSOC);

            $order['items'] = $order_items;
            sendResponse(true, "Order details retrieved successfully", $order);

        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }

    public function updateOrderStatus($order_id, $status) {
        try {
            $valid_statuses = ['pending', 'confirmed', 'preparing', 'out_for_delivery', 'delivered'];
            
            if (!in_array($status, $valid_statuses)) {
                sendResponse(false, "Invalid status");
                return;
            }

            $query = "UPDATE " . $this->table . " SET status = ? WHERE id = ?";
            $stmt = $this->conn->prepare($query);
            $stmt->execute([$status, $order_id]);

            sendResponse(true, "Order status updated successfully");
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }

    public function getAllOrders($filters = []) {
        try {
            $query = "SELECT o.*, u.full_name, u.phone, 
                     COUNT(oi.id) as items_count
                     FROM " . $this->table . " o 
                     JOIN users u ON o.user_id = u.id
                     LEFT JOIN order_items oi ON o.id = oi.order_id";
            
            $where = [];
            $params = [];

            // Add filters
            if (!empty($filters['status'])) {
                $where[] = "o.status = ?";
                $params[] = $filters['status'];
            }

            if (!empty($filters['date_from'])) {
                $where[] = "DATE(o.order_date) >= ?";
                $params[] = $filters['date_from'];
            }

            if (!empty($filters['date_to'])) {
                $where[] = "DATE(o.order_date) <= ?";
                $params[] = $filters['date_to'];
            }

            if (!empty($where)) {
                $query .= " WHERE " . implode(" AND ", $where);
            }

            $query .= " GROUP BY o.id ORDER BY o.order_date DESC";

            $stmt = $this->conn->prepare($query);
            $stmt->execute($params);
            $orders = $stmt->fetchAll(PDO::FETCH_ASSOC);

            sendResponse(true, "Orders retrieved successfully", $orders);
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }
}

// Handle requests
$database = new Database();
$db = $database->getConnection();
$order = new Order($db);

$method = $_SERVER['REQUEST_METHOD'];
$input = json_decode(file_get_contents('php://input'), true);

if ($method == 'POST') {
    $action = $_GET['action'] ?? '';
    
    if ($action == 'create') {
        $order->createOrder($input);
    } elseif ($action == 'update_status') {
        $order->updateOrderStatus($input['order_id'], $input['status']);
    } else {
        sendResponse(false, "Invalid action");
    }
} elseif ($method == 'GET') {
    $action = $_GET['action'] ?? '';
    $user_id = $_GET['user_id'] ?? '';
    $order_id = $_GET['order_id'] ?? '';
    
    if ($action == 'user_orders' && $user_id) {
        $order->getUserOrders($user_id);
    } elseif ($action == 'details' && $order_id) {
        $user_id_param = $_GET['user_id'] ?? null;
        $order->getOrderDetails($order_id, $user_id_param);
    } elseif ($action == 'all_orders') {
        $filters = [
            'status' => $_GET['status'] ?? '',
            'date_from' => $_GET['date_from'] ?? '',
            'date_to' => $_GET['date_to'] ?? ''
        ];
        $order->getAllOrders($filters);
    } else {
        sendResponse(false, "Invalid action or missing parameters");
    }
}
?>