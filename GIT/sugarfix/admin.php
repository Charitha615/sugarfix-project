<?php
include 'config.php';

class Admin {
    private $conn;

    public function __construct($db) {
        $this->conn = $db;
    }

    // Product Management
    public function addProduct($data) {
        try {
            $query = "INSERT INTO products 
                     (name, description, price, image_url, category_id, ingredients, weight) 
                     VALUES (?, ?, ?, ?, ?, ?, ?)";
            
            $stmt = $this->conn->prepare($query);
            $stmt->execute([
                $data['name'],
                $data['description'],
                $data['price'],
                $data['image_url'] ?? '',
                $data['category_id'],
                $data['ingredients'] ?? '',
                $data['weight'] ?? ''
            ]);

            sendResponse(true, "Product added successfully", [
                'product_id' => $this->conn->lastInsertId()
            ]);
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }

    public function updateProduct($id, $data) {
        try {
            $query = "UPDATE products SET 
                     name = ?, description = ?, price = ?, image_url = ?, 
                     category_id = ?, ingredients = ?, weight = ?, is_available = ?
                     WHERE id = ?";
            
            $stmt = $this->conn->prepare($query);
            $stmt->execute([
                $data['name'],
                $data['description'],
                $data['price'],
                $data['image_url'] ?? '',
                $data['category_id'],
                $data['ingredients'] ?? '',
                $data['weight'] ?? '',
                $data['is_available'] ?? 1,
                $id
            ]);

            sendResponse(true, "Product updated successfully");
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }

    public function deleteProduct($id) {
        try {
            // Check if product is in any orders
            $check_query = "SELECT COUNT(*) as order_count FROM order_items WHERE product_id = ?";
            $check_stmt = $this->conn->prepare($check_query);
            $check_stmt->execute([$id]);
            $result = $check_stmt->fetch(PDO::FETCH_ASSOC);

            if ($result['order_count'] > 0) {
                // Soft delete - set as unavailable
                $query = "UPDATE products SET is_available = 0 WHERE id = ?";
                $message = "Product marked as unavailable (exists in orders)";
            } else {
                // Hard delete
                $query = "DELETE FROM products WHERE id = ?";
                $message = "Product deleted successfully";
            }

            $stmt = $this->conn->prepare($query);
            $stmt->execute([$id]);

            sendResponse(true, $message);
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }

    // Category Management
    public function addCategory($data) {
        try {
            $query = "INSERT INTO categories (name, description) VALUES (?, ?)";
            $stmt = $this->conn->prepare($query);
            $stmt->execute([$data['name'], $data['description'] ?? '']);

            sendResponse(true, "Category added successfully", [
                'category_id' => $this->conn->lastInsertId()
            ]);
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }

    public function updateCategory($id, $data) {
        try {
            $query = "UPDATE categories SET name = ?, description = ? WHERE id = ?";
            $stmt = $this->conn->prepare($query);
            $stmt->execute([$data['name'], $data['description'] ?? '', $id]);

            sendResponse(true, "Category updated successfully");
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }

    public function deleteCategory($id) {
        try {
            // Check if category has products
            $check_query = "SELECT COUNT(*) as product_count FROM products WHERE category_id = ?";
            $check_stmt = $this->conn->prepare($check_query);
            $check_stmt->execute([$id]);
            $result = $check_stmt->fetch(PDO::FETCH_ASSOC);

            if ($result['product_count'] > 0) {
                sendResponse(false, "Cannot delete category - it contains products");
                return;
            }

            $query = "DELETE FROM categories WHERE id = ?";
            $stmt = $this->conn->prepare($query);
            $stmt->execute([$id]);

            sendResponse(true, "Category deleted successfully");
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }

    // User Management
    public function getAllUsers() {
        try {
            $query = "SELECT id, username, email, full_name, phone, address, user_type, created_at 
                     FROM users ORDER BY created_at DESC";
            $stmt = $this->conn->prepare($query);
            $stmt->execute();
            $users = $stmt->fetchAll(PDO::FETCH_ASSOC);
            sendResponse(true, "Users retrieved successfully", $users);
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }

    public function updateUser($id, $data) {
        try {
            $query = "UPDATE users SET full_name = ?, phone = ?, address = ?, user_type = ? WHERE id = ?";
            $stmt = $this->conn->prepare($query);
            $stmt->execute([
                $data['full_name'],
                $data['phone'] ?? '',
                $data['address'] ?? '',
                $data['user_type'],
                $id
            ]);

            sendResponse(true, "User updated successfully");
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }

    // Dashboard Statistics
    public function getDashboardStats() {
        try {
            $stats = [];

            // Total orders
            $orders_query = "SELECT COUNT(*) as total_orders, 
                           SUM(total_amount) as total_revenue,
                           AVG(total_amount) as avg_order_value
                           FROM orders";
            $orders_stmt = $this->conn->prepare($orders_query);
            $orders_stmt->execute();
            $stats = array_merge($stats, $orders_stmt->fetch(PDO::FETCH_ASSOC));

            // Total users
            $users_query = "SELECT COUNT(*) as total_users FROM users WHERE user_type = 'customer'";
            $users_stmt = $this->conn->prepare($users_query);
            $users_stmt->execute();
            $stats = array_merge($stats, $users_stmt->fetch(PDO::FETCH_ASSOC));

            // Total products
            $products_query = "SELECT COUNT(*) as total_products FROM products WHERE is_available = 1";
            $products_stmt = $this->conn->prepare($products_query);
            $products_stmt->execute();
            $stats = array_merge($stats, $products_stmt->fetch(PDO::FETCH_ASSOC));

            // Recent orders
            $recent_orders_query = "SELECT o.*, u.full_name 
                                   FROM orders o 
                                   JOIN users u ON o.user_id = u.id 
                                   ORDER BY o.order_date DESC 
                                   LIMIT 5";
            $recent_orders_stmt = $this->conn->prepare($recent_orders_query);
            $recent_orders_stmt->execute();
            $stats['recent_orders'] = $recent_orders_stmt->fetchAll(PDO::FETCH_ASSOC);

            // Order status counts
            $status_query = "SELECT status, COUNT(*) as count 
                            FROM orders 
                            GROUP BY status";
            $status_stmt = $this->conn->prepare($status_query);
            $status_stmt->execute();
            $stats['order_statuses'] = $status_stmt->fetchAll(PDO::FETCH_ASSOC);

            sendResponse(true, "Dashboard stats retrieved successfully", $stats);
        } catch (Exception $e) {
            sendResponse(false, "Error: " . $e->getMessage());
        }
    }
}

// Handle requests
$database = new Database();
$db = $database->getConnection();
$admin = new Admin($db);

$method = $_SERVER['REQUEST_METHOD'];
$input = json_decode(file_get_contents('php://input'), true);

if ($method == 'POST') {
    $action = $_GET['action'] ?? '';
    $id = $_GET['id'] ?? '';
    
    if ($action == 'add_product') {
        $admin->addProduct($input);
    } elseif ($action == 'update_product' && $id) {
        $admin->updateProduct($id, $input);
    } elseif ($action == 'delete_product' && $id) {
        $admin->deleteProduct($id);
    } elseif ($action == 'add_category') {
        $admin->addCategory($input);
    } elseif ($action == 'update_category' && $id) {
        $admin->updateCategory($id, $input);
    } elseif ($action == 'delete_category' && $id) {
        $admin->deleteCategory($id);
    } elseif ($action == 'update_user' && $id) {
        $admin->updateUser($id, $input);
    } else {
        sendResponse(false, "Invalid action or missing parameters");
    }
} elseif ($method == 'GET') {
    $action = $_GET['action'] ?? '';
    
    if ($action == 'all_users') {
        $admin->getAllUsers();
    } elseif ($action == 'dashboard_stats') {
        $admin->getDashboardStats();
    } else {
        sendResponse(false, "Invalid action");
    }
}
?>