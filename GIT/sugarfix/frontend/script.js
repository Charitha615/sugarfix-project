const API_BASE = 'http://localhost/sugarfix';

// Global variables
let currentUser = null;
let cartItems = [];

// DOM Content Loaded
document.addEventListener('DOMContentLoaded', function() {
    // Initialize only what exists on current page
    initPage();
});

// Initialize page based on available elements
function initPage() {
    checkAuthStatus();
    updateCartCount();
    
    // Check if elements exist before trying to use them
    if (document.getElementById('categories-grid')) {
        loadCategories();
    }
    
    if (document.getElementById('products-grid')) {
        loadPopularProducts();
    }
    
    // Event listeners for modals
    setupModalListeners();
    
    // Event listeners for forms
    setupFormListeners();
    
    // Hamburger menu
    setupMobileMenu();
}

// Authentication Functions
function checkAuthStatus() {
    const userData = localStorage.getItem('currentUser');
    if (userData) {
        currentUser = JSON.parse(userData);
        showUserMenu();
    }
}

function showUserMenu() {
    const authButtons = document.getElementById('auth-buttons');
    const userMenu = document.getElementById('user-menu');
    const usernameDisplay = document.getElementById('username-display');
    
    if (authButtons) authButtons.style.display = 'none';
    if (userMenu) userMenu.style.display = 'block';
    if (usernameDisplay) usernameDisplay.textContent = currentUser.username;
}

function showLogin() {
    const loginModal = document.getElementById('login-modal');
    const registerModal = document.getElementById('register-modal');
    
    if (loginModal) loginModal.style.display = 'block';
    if (registerModal) registerModal.style.display = 'none';
}

function showRegister() {
    const loginModal = document.getElementById('login-modal');
    const registerModal = document.getElementById('register-modal');
    
    if (registerModal) registerModal.style.display = 'block';
    if (loginModal) loginModal.style.display = 'none';
}

function logout() {
    localStorage.removeItem('currentUser');
    currentUser = null;
    cartItems = [];
    
    const authButtons = document.getElementById('auth-buttons');
    const userMenu = document.getElementById('user-menu');
    
    if (authButtons) authButtons.style.display = 'block';
    if (userMenu) userMenu.style.display = 'none';
    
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
    const loadingEl = document.getElementById('loading');
    if (loadingEl) {
        loadingEl.style.display = show ? 'flex' : 'none';
    }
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
    if (!grid) return;
    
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
    if (!grid) return;
    
    grid.innerHTML = products.map(product => `
        <div class="product-card">
            <div class="product-image">
                ${product.image_url ? 
                    `<img src="${product.image_url}" alt="${product.name}" 
                          onerror="this.onerror=null; this.src='images/cake-placeholder.jpg'">` :
                    `<div class="product-image-placeholder">
                        <i class="fas fa-birthday-cake"></i>
                    </div>`
                }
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
    const cartCount = document.getElementById('cart-count');
    if (!cartCount) return;
    
    if (!currentUser) {
        cartCount.textContent = '0';
        return;
    }
    
    try {
        const data = await apiCall(`cart.php?action=get&user_id=${currentUser.id}`);
        cartItems = data.data || [];
        cartCount.textContent = cartItems.length;
    } catch (error) {
        console.error('Error updating cart count:', error);
        cartCount.textContent = '0';
    }
}

// Modal Functions
function setupModalListeners() {
    // Close modals when clicking X
    document.querySelectorAll('.close').forEach(closeBtn => {
        closeBtn.addEventListener('click', function() {
            const modal = this.closest('.modal');
            if (modal) {
                modal.style.display = 'none';
            }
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
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            await handleLogin();
        });
    }
    
    // Register form
    const registerForm = document.getElementById('register-form');
    if (registerForm) {
        registerForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            await handleRegister();
        });
    }
}

async function handleLogin() {
    const usernameInput = document.getElementById('login-username');
    const passwordInput = document.getElementById('login-password');
    
    if (!usernameInput || !passwordInput) return;
    
    const username = usernameInput.value;
    const password = passwordInput.value;
    
    try {
        const data = await apiCall('auth.php?action=login', {
            method: 'POST',
            body: JSON.stringify({ username, password })
        });
        
        currentUser = data.data;
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
        
        const loginModal = document.getElementById('login-modal');
        if (loginModal) loginModal.style.display = 'none';
        
        showUserMenu();
        updateCartCount();
        showMessage('Login successful!', 'success');
        
        // Reload products to update add to cart buttons
        if (document.getElementById('products-grid')) {
            loadPopularProducts();
        }
    } catch (error) {
        console.error('Login error:', error);
    }
}

async function handleRegister() {
    const regUsername = document.getElementById('reg-username');
    const regEmail = document.getElementById('reg-email');
    const regPassword = document.getElementById('reg-password');
    const regConfirmPassword = document.getElementById('reg-confirm-password');
    const regFullname = document.getElementById('reg-fullname');
    const regPhone = document.getElementById('reg-phone');
    const regAddress = document.getElementById('reg-address');
    
    if (!regUsername || !regEmail || !regPassword || !regConfirmPassword) return;
    
    const formData = {
        username: regUsername.value,
        email: regEmail.value,
        password: regPassword.value,
        full_name: regFullname ? regFullname.value : '',
        phone: regPhone ? regPhone.value : '',
        address: regAddress ? regAddress.value : ''
    };
    
    const confirmPassword = regConfirmPassword.value;
    
    if (formData.password !== confirmPassword) {
        showMessage('Passwords do not match', 'error');
        return;
    }
    
    try {
        const data = await apiCall('auth.php?action=register', {
            method: 'POST',
            body: JSON.stringify(formData)
        });
        
        const registerModal = document.getElementById('register-modal');
        if (registerModal) registerModal.style.display = 'none';
        
        showMessage('Registration successful! Please login.', 'success');
        showLogin();
        
        // Clear form
        const registerForm = document.getElementById('register-form');
        if (registerForm) registerForm.reset();
    } catch (error) {
        console.error('Registration error:', error);
    }
}

// Mobile Menu
function setupMobileMenu() {
    const hamburger = document.querySelector('.hamburger');
    const navMenu = document.querySelector('.nav-menu');
    
    if (hamburger && navMenu) {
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