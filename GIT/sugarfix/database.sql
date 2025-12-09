CREATE DATABASE sugarfix_cakes;
USE sugarfix_cakes;

-- Users table
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    address TEXT,
    user_type ENUM('customer', 'admin') DEFAULT 'customer',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Categories table
CREATE TABLE categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Products table
CREATE TABLE products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    price DECIMAL(10,2) NOT NULL,
    image_url VARCHAR(255),
    category_id INT,
    ingredients TEXT,
    weight VARCHAR(50),
    is_available BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id)
);

-- Cart table
CREATE TABLE cart (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
);

-- Orders table
CREATE TABLE orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    total_amount DECIMAL(10,2) NOT NULL,
    status ENUM('pending', 'confirmed', 'preparing', 'out_for_delivery', 'delivered') DEFAULT 'pending',
    delivery_address TEXT NOT NULL,
    customer_notes TEXT,
    order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Order items table
CREATE TABLE order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
);

-- Insert sample data
INSERT INTO categories (name, description) VALUES 
('Birthday Cakes', 'Special cakes for birthday celebrations'),
('Wedding Cakes', 'Elegant cakes for wedding ceremonies'),
('Custom Cakes', 'Customized cakes as per your requirements'),
('Cupcakes', 'Delicious cupcakes in various flavors');

INSERT INTO products (name, description, price, category_id, ingredients, weight) VALUES 
('Chocolate Fantasy', 'Rich chocolate cake with creamy chocolate frosting', 25.99, 1, 'Flour, Sugar, Cocoa, Eggs, Butter, Milk', '1kg'),
('Vanilla Dream', 'Classic vanilla cake with buttercream frosting', 22.99, 1, 'Flour, Sugar, Vanilla, Eggs, Butter', '1kg'),
('Red Velvet Delight', 'Moist red velvet cake with cream cheese frosting', 28.99, 1, 'Flour, Sugar, Cocoa, Buttermilk, Food Color', '1.2kg'),
('Wedding Elegance', 'Three-tier wedding cake with floral decorations', 199.99, 2, 'Flour, Sugar, Eggs, Butter, Almonds', '5kg'),
('Custom Photo Cake', 'Custom cake with your favorite photo printed', 35.99, 3, 'Flour, Sugar, Eggs, Butter, Food Grade Ink', '1.5kg'),
('Chocolate Cupcakes', 'Six pieces of chocolate cupcakes with sprinkles', 12.99, 4, 'Flour, Sugar, Cocoa, Eggs, Butter', '500g');

-- Create admin user (password: admin123)
INSERT INTO users (username, email, password, full_name, user_type) VALUES 
('admin', 'admin@sugarfix.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'System Administrator', 'admin');