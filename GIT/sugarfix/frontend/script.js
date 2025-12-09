const API_BASE = 'http://localhost/sugarfix';

// Global variables
let currentUser = null;
let cartItems = [];

// DOM Content Loaded
document.addEventListener('DOMContentLoaded', function() {
    checkAuthStatus();
    loadCategories();
    loadPopularProducts();
    updateCartCount();
    
    // Event listeners for modals
    setupModalListeners();
    
    // Event listeners for forms
    setupFormListeners();
    
    // Hamburger menu
    setupMobileMenu();
});

// Authentication Functions
function checkAuthStatus() {
    const userData = localStorage.getItem('currentUser');
    if (userData) {
        currentUser = JSON.parse(userData);
        showUserMenu();
    }
}

function showUserMenu() {
    document.getElementById('auth-buttons').style.display = 'none';
    document.getElementById('user-menu').style.display = 'block';
    document.getElementById('username-display').textContent = currentUser.username;
}

function showLogin() {
    document.getElementById('login-modal').style.display = 'block';
    document.getElementById('register-modal').style.display = 'none';
}

function showRegister() {
    document.getElementById('register-modal').style.display = 'none';
    document.getElementById('login-modal').style.display = 'block';
}

function logout() {
    localStorage.removeItem('currentUser');
    currentUser = null;
    cartItems = [];
    document.getElementById('auth-buttons').style.display = 'block';
    document.getElementById('user-menu').style.display = 'none';
    updateCartCount();
    showMessage('Logged out successfully', 'success');
}

// API Call Functions
async function apiCall(endpoint, options = {}) {
    showLoading(true);
    try {
        const response = await fetch(`${API_BASE}/${endpoint}`, {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });
        
        const data = await response.json();
        showLoading(false);
        
        if (!data.success) {
            throw new Error(data.message);
        }
        
        return data;
    } catch (error) {
        showLoading(false);
        showMessage(error.message, 'error');
        throw error;
    }
}

function showLoading(show) {
    document.getElementById('loading').style.display = show ? 'flex' : 'none';
}

function showMessage(message, type = 'info') {
    // Create toast message
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    toast.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        border-radius: 5px;
        color: white;
        z-index: 4000;
        animation: slideIn 0.3s ease;
    `;
    
    if (type === 'success') toast.style.background = '#4CAF50';
    else if (type === 'error') toast.style.background = '#f44336';
    else toast.style.background = '#2196F3';
    
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.remove();
    }, 3000);
}

// Categories Functions
async function loadCategories() {
    try {
        const data = await apiCall('categories.php');
        displayCategories(data.data);
    } catch (error) {
        console.error('Error loading categories:', error);
    }
}

function displayCategories(categories) {
    const grid = document.getElementById('categories-grid');
    grid.innerHTML = categories.map(category => `
        <div class="category-card" onclick="window.location.href='products.html?category=${category.id}'">
            <i class="fas fa-birthday-cake"></i>
            <h3>${category.name}</h3>
            <p>${category.description || 'Delicious cakes for every occasion'}</p>
        </div>
    `).join('');
}

// Products Functions
async function loadPopularProducts() {
    try {
        const data = await apiCall('search.php?action=popular&limit=4');
        displayProducts(data.data);
    } catch (error) {
        console.error('Error loading products:', error);
    }
}

function displayProducts(products) {
    const grid = document.getElementById('products-grid');
    grid.innerHTML = products.map(product => `
        <div class="product-card">
            <div class="product-image">
                <i class="fas fa-birthday-cake"></i>
            </div>
            <div class="product-info">
                <h3>${product.name}</h3>
                <div class="product-price">$${product.price}</div>
                <p class="product-description">${product.description}</p>
                <p><strong>Weight:</strong> ${product.weight}</p>
                <button class="btn-add-cart" onclick="addToCart(${product.id})" 
                        ${!currentUser ? 'disabled' : ''}>
                    ${!currentUser ? 'Login to Add' : 'Add to Cart'}
                </button>
            </div>
        </div>
    `).join('');
}

// Cart Functions
async function addToCart(productId) {
    if (!currentUser) {
        showMessage('Please login to add items to cart', 'error');
        showLogin();
        return;
    }
    
    try {
        await apiCall('cart.php?action=add', {
            method: 'POST',
            body: JSON.stringify({
                user_id: currentUser.id,
                product_id: productId,
                quantity: 1
            })
        });
        
        updateCartCount();
        showMessage('Product added to cart!', 'success');
    } catch (error) {
        console.error('Error adding to cart:', error);
    }
}

async function updateCartCount() {
    if (!currentUser) {
        document.getElementById('cart-count').textContent = '0';
        return;
    }
    
    try {
        const data = await apiCall(`cart.php?action=get&user_id=${currentUser.id}`);
        cartItems = data.data || [];
        document.getElementById('cart-count').textContent = cartItems.length;
    } catch (error) {
        console.error('Error updating cart count:', error);
    }
}

// Modal Functions
function setupModalListeners() {
    // Close modals when clicking X
    document.querySelectorAll('.close').forEach(closeBtn => {
        closeBtn.addEventListener('click', function() {
            this.closest('.modal').style.display = 'none';
        });
    });
    
    // Close modals when clicking outside
    window.addEventListener('click', function(event) {
        if (event.target.classList.contains('modal')) {
            event.target.style.display = 'none';
        }
    });
}

// Form Functions
function setupFormListeners() {
    // Login form
    document.getElementById('login-form').addEventListener('submit', async function(e) {
        e.preventDefault();
        await handleLogin();
    });
    
    // Register form
    document.getElementById('register-form').addEventListener('submit', async function(e) {
        e.preventDefault();
        await handleRegister();
    });
}

async function handleLogin() {
    const username = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;
    
    try {
        const data = await apiCall('auth.php?action=login', {
            method: 'POST',
            body: JSON.stringify({ username, password })
        });
        
        currentUser = data.data;
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
        document.getElementById('login-modal').style.display = 'none';
        showUserMenu();
        updateCartCount();
        showMessage('Login successful!', 'success');
        
        // Reload products to update add to cart buttons
        loadPopularProducts();
    } catch (error) {
        console.error('Login error:', error);
    }
}

async function handleRegister() {
    const formData = {
        username: document.getElementById('reg-username').value,
        email: document.getElementById('reg-email').value,
        password: document.getElementById('reg-password').value,
        full_name: document.getElementById('reg-fullname').value,
        phone: document.getElementById('reg-phone').value,
        address: document.getElementById('reg-address').value
    };
    
    const confirmPassword = document.getElementById('reg-confirm-password').value;
    
    if (formData.password !== confirmPassword) {
        showMessage('Passwords do not match', 'error');
        return;
    }
    
    try {
        const data = await apiCall('auth.php?action=register', {
            method: 'POST',
            body: JSON.stringify(formData)
        });
        
        document.getElementById('register-modal').style.display = 'none';
        showMessage('Registration successful! Please login.', 'success');
        showLogin();
        
        // Clear form
        document.getElementById('register-form').reset();
    } catch (error) {
        console.error('Registration error:', error);
    }
}

// Mobile Menu
function setupMobileMenu() {
    const hamburger = document.querySelector('.hamburger');
    const navMenu = document.querySelector('.nav-menu');
    
    if (hamburger) {
        hamburger.addEventListener('click', function() {
            navMenu.classList.toggle('active');
        });
    }
}

// Utility function to get URL parameters
function getUrlParams() {
    const params = new URLSearchParams(window.location.search);
    const result = {};
    for (const [key, value] of params) {
        result[key] = value;
    }
    return result;
}