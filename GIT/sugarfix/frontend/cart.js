// cart.js - Enhanced Cart Functionality

// Remove these duplicate declarations since they're in script.js
// const API_BASE = 'http://localhost/sugarfix';

// Use the existing cartItems array from script.js instead of redeclaring
// let cartItems = [];

// Cart page specific variables
let currentStep = 1;
let orderData = {
    delivery: 'standard',
    payment: 'credit_card',
    address: '',
    notes: ''
};

// Initialize cart page
document.addEventListener('DOMContentLoaded', function() {
    if (window.location.pathname.includes('cart.html')) {
        initializeCartPage();
    }
});

function initializeCartPage() {
    if (!currentUser) {
        showMessage('Please login to view your cart', 'error');
        setTimeout(() => window.location.href = 'index.html', 1500);
        return;
    }
    
    loadCart();
    loadRecommendations();
    loadRecentlyViewed();
    setupCartEvents();
}

// Load cart items
async function loadCart() {
    try {
        showCartLoading(true);
        const data = await apiCall(`cart.php?action=get&user_id=${currentUser.id}`);
        
        // Use the global cartItems array from script.js
        window.cartItems = data.data || [];
        
        showCartLoading(false);
        displayCart();
        updateCartCount();
        updateSummary();
    } catch (error) {
        showCartLoading(false);
        console.error('Error loading cart:', error);
        showMessage('Failed to load cart items', 'error');
    }
}

// Show/hide cart loading
function showCartLoading(show) {
    const loadingCart = document.querySelector('.loading-cart');
    if (loadingCart) {
        loadingCart.style.display = show ? 'block' : 'none';
    }
}

// Display cart items
function displayCart() {
    const cartContent = document.getElementById('cart-content');
    const emptyCart = document.getElementById('empty-cart');
    
    if (!window.cartItems || window.cartItems.length === 0) {
        if (cartContent) cartContent.style.display = 'none';
        if (emptyCart) emptyCart.style.display = 'block';
        return;
    }
    
    if (cartContent) cartContent.style.display = 'block';
    if (emptyCart) emptyCart.style.display = 'none';
    
    cartContent.innerHTML = window.cartItems.map(item => createCartItemHTML(item)).join('');
    
    // Update item count
    const itemCount = document.getElementById('item-count');
    if (itemCount) {
        itemCount.textContent = window.cartItems.reduce((sum, item) => sum + parseInt(item.quantity), 0);
    }
}

// Create cart item HTML
function createCartItemHTML(item) {
    // Ensure price is a number
    const price = parseFloat(item.price) || 0;
    const quantity = parseInt(item.quantity) || 1;
    const itemTotal = (quantity * price).toFixed(2);
    
    const stockWarning = item.stock && quantity > item.stock ? 
        `<div class="stock-warning">
            <i class="fas fa-exclamation-triangle"></i>
            Only ${item.stock} left in stock
        </div>` : '';
    
    return `
        <div class="cart-item" data-product-id="${item.product_id}">
            <div class="item-image">
                ${item.image_url ? 
                    `<img src="${item.image_url}" alt="${item.name}" 
                          onerror="this.src='images/cake-placeholder.jpg'">` :
                    `<i class="fas fa-birthday-cake"></i>`
                }
            </div>
            <div class="item-details">
                <h3>${item.name}</h3>
                <p class="item-price">$${price.toFixed(2)} each</p>
                ${item.weight ? `<p class="item-weight">${item.weight}</p>` : ''}
                ${stockWarning}
            </div>
            <div class="item-quantity">
                <div class="quantity-controls">
                    <button class="quantity-btn" onclick="updateQuantity(${item.product_id}, ${quantity - 1})" 
                            ${quantity <= 1 ? 'disabled' : ''}>
                        <i class="fas fa-minus"></i>
                    </button>
                    <input type="number" class="quantity-input" value="${quantity}" min="1" max="${item.stock || 10}"
                           onchange="updateQuantityFromInput(${item.product_id}, this.value)">
                    <button class="quantity-btn" onclick="updateQuantity(${item.product_id}, ${quantity + 1})"
                            ${item.stock && quantity >= item.stock ? 'disabled' : ''}>
                        <i class="fas fa-plus"></i>
                    </button>
                </div>
            </div>
            <div class="item-total">$${itemTotal}</div>
            <button class="btn-remove" onclick="removeFromCart(${item.product_id})" title="Remove item">
                <i class="fas fa-trash"></i>
            </button>
        </div>
    `;
}

// Update cart summary
function updateSummary() {
    if (!window.cartItems) return;
    
    const subtotal = window.cartItems.reduce((sum, item) => {
        const price = parseFloat(item.price) || 0;
        const quantity = parseInt(item.quantity) || 1;
        return sum + (quantity * price);
    }, 0);
    
    const deliveryFee = getDeliveryFee();
    const tax = subtotal * 0.1; // 10% tax
    const discount = getDiscountAmount();
    const total = subtotal + deliveryFee + tax - discount;
    
    // Update summary elements
    const subtotalEl = document.getElementById('subtotal');
    const deliveryFeeEl = document.getElementById('delivery-fee');
    const taxEl = document.getElementById('tax');
    const discountEl = document.getElementById('discount-amount');
    const totalEl = document.getElementById('total-amount');
    const checkoutBtn = document.getElementById('checkout-btn');
    
    if (subtotalEl) subtotalEl.textContent = `$${subtotal.toFixed(2)}`;
    if (deliveryFeeEl) deliveryFeeEl.textContent = `$${deliveryFee.toFixed(2)}`;
    if (taxEl) taxEl.textContent = `$${tax.toFixed(2)}`;
    if (discountEl) discountEl.textContent = `-$${discount.toFixed(2)}`;
    if (totalEl) totalEl.textContent = `$${total.toFixed(2)}`;
    
    // Enable/disable checkout button
    if (checkoutBtn) {
        checkoutBtn.disabled = !window.cartItems || window.cartItems.length === 0;
    }
    
    // Store in order data
    orderData.subtotal = subtotal;
    orderData.deliveryFee = deliveryFee;
    orderData.tax = tax;
    orderData.discount = discount;
    orderData.total = total;
}

// Get delivery fee based on selection
function getDeliveryFee() {
    const selectedDelivery = document.querySelector('input[name="delivery"]:checked');
    if (!selectedDelivery) return 5.00;
    
    switch(selectedDelivery.value) {
        case 'standard': return 5.00;
        case 'express': return 10.00;
        case 'pickup': return 0.00;
        default: return 5.00;
    }
}

// Get discount amount
function getDiscountAmount() {
    // This would typically check a discount code
    // For now, return 0 or implement discount logic
    return 0;
}

// Update quantity functions
async function updateQuantity(productId, newQuantity) {
    if (newQuantity < 1) {
        removeFromCart(productId);
        return;
    }
    
    // Check stock if available
    const item = window.cartItems.find(i => i.product_id == productId);
    if (item && item.stock && newQuantity > item.stock) {
        showMessage(`Only ${item.stock} items available in stock`, 'error');
        return;
    }
    
    try {
        await apiCall('cart.php?action=update', {
            method: 'POST',
            body: JSON.stringify({
                user_id: currentUser.id,
                product_id: productId,
                quantity: newQuantity
            })
        });
        
        // Update locally
        const index = window.cartItems.findIndex(i => i.product_id == productId);
        if (index !== -1) {
            window.cartItems[index].quantity = newQuantity;
            if (window.cartItems[index].quantity === 0) {
                window.cartItems.splice(index, 1);
            }
        }
        
        displayCart();
        updateSummary();
        updateCartCount();
        showMessage('Cart updated', 'success');
    } catch (error) {
        console.error('Error updating quantity:', error);
        showMessage('Failed to update cart', 'error');
    }
}

function updateQuantityFromInput(productId, value) {
    const newQuantity = parseInt(value);
    if (isNaN(newQuantity) || newQuantity < 1) {
        updateQuantity(productId, 1);
    } else {
        updateQuantity(productId, newQuantity);
    }
}

// Remove from cart
async function removeFromCart(productId) {
    if (!confirm('Are you sure you want to remove this item from your cart?')) {
        return;
    }
    
    try {
        await apiCall('cart.php?action=remove', {
            method: 'POST',
            body: JSON.stringify({
                user_id: currentUser.id,
                product_id: productId
            })
        });
        
        // Remove from local array
        window.cartItems = window.cartItems.filter(item => item.product_id != productId);
        
        displayCart();
        updateSummary();
        updateCartCount();
        showMessage('Item removed from cart', 'success');
    } catch (error) {
        console.error('Error removing from cart:', error);
        showMessage('Failed to remove item', 'error');
    }
}

// Clear entire cart
async function clearCart() {
    if (!window.cartItems || window.cartItems.length === 0) return;
    
    if (!confirm('Are you sure you want to clear your entire cart?')) {
        return;
    }
    
    try {
        await apiCall('cart.php?action=clear', {
            method: 'POST',
            body: JSON.stringify({
                user_id: currentUser.id
            })
        });
        
        window.cartItems = [];
        displayCart();
        updateSummary();
        updateCartCount();
        showMessage('Cart cleared successfully', 'success');
    } catch (error) {
        console.error('Error clearing cart:', error);
        showMessage('Failed to clear cart', 'error');
    }
}

// Apply discount code
function applyDiscount() {
    const codeInput = document.getElementById('discount-code');
    const discountAmount = document.getElementById('discount-amount');
    
    if (!codeInput || !discountAmount) return;
    
    const code = codeInput.value.trim().toUpperCase();
    
    // Simple discount logic - in production, this would validate against a database
    const validCodes = {
        'SUGAR10': 0.1, // 10% off
        'SWEET15': 0.15, // 15% off
        'CAKE20': 0.2, // 20% off
        'FREESHIP': 'free_shipping'
    };
    
    if (!code) {
        showMessage('Please enter a discount code', 'error');
        return;
    }
    
    if (validCodes[code]) {
        const discount = validCodes[code];
        if (discount === 'free_shipping') {
            // Handle free shipping
            discountAmount.textContent = '-$5.00';
            orderData.discount = 5.00;
            showMessage('Free shipping applied!', 'success');
        } else {
            // Percentage discount
            const discountValue = orderData.subtotal * discount;
            discountAmount.textContent = `-$${discountValue.toFixed(2)}`;
            orderData.discount = discountValue;
            showMessage(`Discount applied! ${discount * 100}% off`, 'success');
        }
        
        // Update total
        const total = orderData.subtotal + orderData.deliveryFee + orderData.tax - orderData.discount;
        document.getElementById('total-amount').textContent = `$${total.toFixed(2)}`;
        orderData.total = total;
        orderData.discountCode = code;
        
        codeInput.disabled = true;
    } else {
        showMessage('Invalid discount code', 'error');
        codeInput.value = '';
        codeInput.focus();
    }
}

// Load recommendations - Use a different endpoint
async function loadRecommendations() {
    try {
        // Try a different endpoint - use get_all instead of popular
        const data = await apiCall('products.php?action=get_all&limit=4');
        const grid = document.querySelector('.recommendations-grid');
        
        if (grid && data.data) {
            // Take first 4 products
            const recommendations = data.data.slice(0, 4);
            grid.innerHTML = recommendations.map(product => {
                const price = parseFloat(product.price) || 0;
                return `
                    <div class="recommendation-card">
                        <i class="fas fa-birthday-cake"></i>
                        <h4>${product.name}</h4>
                        <div class="recommendation-price">$${price.toFixed(2)}</div>
                        <button class="btn-add-cart-small" onclick="addToCartFromCart(${product.id})">
                            Add to Cart
                        </button>
                    </div>
                `;
            }).join('');
        }
    } catch (error) {
        console.error('Error loading recommendations:', error);
        // Fallback to static recommendations
        loadFallbackRecommendations();
    }
}

function loadFallbackRecommendations() {
    const grid = document.querySelector('.recommendations-grid');
    if (grid) {
        grid.innerHTML = `
            <div class="recommendation-card">
                <i class="fas fa-birthday-cake"></i>
                <h4>Chocolate Fudge</h4>
                <div class="recommendation-price">$29.99</div>
                <button class="btn-add-cart-small" onclick="addToCartFromCart(1)">
                    Add to Cart
                </button>
            </div>
            <div class="recommendation-card">
                <i class="fas fa-birthday-cake"></i>
                <h4>Red Velvet</h4>
                <div class="recommendation-price">$34.99</div>
                <button class="btn-add-cart-small" onclick="addToCartFromCart(2)">
                    Add to Cart
                </button>
            </div>
            <div class="recommendation-card">
                <i class="fas fa-birthday-cake"></i>
                <h4>Carrot Cake</h4>
                <div class="recommendation-price">$27.99</div>
                <button class="btn-add-cart-small" onclick="addToCartFromCart(3)">
                    Add to Cart
                </button>
            </div>
            <div class="recommendation-card">
                <i class="fas fa-birthday-cake"></i>
                <h4>Vanilla Dream</h4>
                <div class="recommendation-price">$24.99</div>
                <button class="btn-add-cart-small" onclick="addToCartFromCart(4)">
                    Add to Cart
                </button>
            </div>
        `;
    }
}

// Load recently viewed (simulated)
function loadRecentlyViewed() {
    // In a real app, this would come from localStorage or API
    const grid = document.querySelector('.recent-products-grid');
    if (grid) {
        grid.innerHTML = `
            <div class="recommendation-card">
                <i class="fas fa-birthday-cake"></i>
                <h4>Chocolate Fudge</h4>
                <div class="recommendation-price">$29.99</div>
                <button class="btn-add-cart-small" onclick="addToCartFromCart(1)">
                    Add to Cart
                </button>
            </div>
            <div class="recommendation-card">
                <i class="fas fa-birthday-cake"></i>
                <h4>Red Velvet</h4>
                <div class="recommendation-price">$34.99</div>
                <button class="btn-add-cart-small" onclick="addToCartFromCart(2)">
                    Add to Cart
                </button>
            </div>
            <div class="recommendation-card">
                <i class="fas fa-birthday-cake"></i>
                <h4>Carrot Cake</h4>
                <div class="recommendation-price">$27.99</div>
                <button class="btn-add-cart-small" onclick="addToCartFromCart(3)">
                    Add to Cart
                </button>
            </div>
            <div class="recommendation-card">
                <i class="fas fa-birthday-cake"></i>
                <h4>Vanilla Dream</h4>
                <div class="recommendation-price">$24.99</div>
                <button class="btn-add-cart-small" onclick="addToCartFromCart(4)">
                    Add to Cart
                </button>
            </div>
        `;
    }
}

// Add to cart from cart page
async function addToCartFromCart(productId) {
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
        
        // Reload cart
        loadCart();
        showMessage('Product added to cart!', 'success');
    } catch (error) {
        console.error('Error adding to cart:', error);
        showMessage('Failed to add to cart', 'error');
    }
}

// Checkout functions
function showCheckoutModal() {
    if (!window.cartItems || window.cartItems.length === 0) {
        showMessage('Your cart is empty', 'error');
        return;
    }
    
    currentStep = 1;
    updateCheckoutSteps();
    loadCheckoutStep(1);
    
    const modal = document.getElementById('checkout-modal');
    if (modal) {
        modal.style.display = 'block';
    }
}

function updateCheckoutSteps() {
    document.querySelectorAll('.step').forEach(step => {
        step.classList.remove('active');
        if (parseInt(step.dataset.step) === currentStep) {
            step.classList.add('active');
        }
    });
}

function loadCheckoutStep(step) {
    const content = document.getElementById('checkout-content');
    if (!content) return;
    
    switch(step) {
        case 1:
            content.innerHTML = createDeliveryStep();
            break;
        case 2:
            content.innerHTML = createPaymentStep();
            break;
        case 3:
            content.innerHTML = createConfirmationStep();
            break;
    }
    
    // Update step navigation
    updateCheckoutSteps();
}

function createDeliveryStep() {
    const address = currentUser.address || '';
    
    return `
        <div class="checkout-step-content">
            <div class="form-section">
                <h3>Delivery Information</h3>
                <div class="form-grid">
                    <div class="form-group">
                        <label>Full Name</label>
                        <input type="text" id="full-name" value="${currentUser.full_name || ''}" required>
                    </div>
                    <div class="form-group">
                        <label>Phone Number</label>
                        <input type="tel" id="phone" value="${currentUser.phone || ''}" required>
                    </div>
                </div>
                
                <div class="form-group">
                    <label>Delivery Address</label>
                    <textarea id="address" rows="4" required>${address}</textarea>
                </div>
                
                <div class="form-group">
                    <label>Delivery Date</label>
                    <input type="date" id="delivery-date" min="${getTomorrowDate()}" required>
                </div>
                
                <div class="form-group">
                    <label>Special Instructions</label>
                    <textarea id="notes" rows="3" placeholder="Any special delivery instructions..."></textarea>
                </div>
            </div>
            
            <div class="checkout-actions">
                <button class="btn-prev" onclick="cancelCheckout()">Cancel</button>
                <button class="btn-next" onclick="goToStep(2)">Continue to Payment</button>
            </div>
        </div>
    `;
}

function createPaymentStep() {
    return `
        <div class="checkout-step-content">
            <div class="form-section">
                <h3>Payment Method</h3>
                <div class="payment-method-options">
                    <div class="payment-method-option ${orderData.payment === 'credit_card' ? 'active' : ''}" 
                         onclick="selectPayment('credit_card')">
                        <i class="fas fa-credit-card"></i>
                        <p>Credit Card</p>
                    </div>
                    <div class="payment-method-option ${orderData.payment === 'paypal' ? 'active' : ''}" 
                         onclick="selectPayment('paypal')">
                        <i class="fab fa-paypal"></i>
                        <p>PayPal</p>
                    </div>
                    <div class="payment-method-option ${orderData.payment === 'cod' ? 'active' : ''}" 
                         onclick="selectPayment('cod')">
                        <i class="fas fa-money-bill-wave"></i>
                        <p>Cash on Delivery</p>
                    </div>
                </div>
                
                <div id="payment-details">
                    ${orderData.payment === 'credit_card' ? createCreditCardForm() : ''}
                </div>
            </div>
            
            <div class="checkout-summary">
                <h4>Order Summary</h4>
                <div class="checkout-summary-item">
                    <span>Subtotal</span>
                    <span>$${orderData.subtotal.toFixed(2)}</span>
                </div>
                <div class="checkout-summary-item">
                    <span>Delivery</span>
                    <span>$${orderData.deliveryFee.toFixed(2)}</span>
                </div>
                <div class="checkout-summary-item">
                    <span>Tax</span>
                    <span>$${orderData.tax.toFixed(2)}</span>
                </div>
                <div class="checkout-summary-item">
                    <span>Discount</span>
                    <span>-$${orderData.discount.toFixed(2)}</span>
                </div>
                <div class="checkout-summary-item" style="font-weight: 600;">
                    <span>Total</span>
                    <span>$${orderData.total.toFixed(2)}</span>
                </div>
            </div>
            
            <div class="checkout-actions">
                <button class="btn-prev" onclick="goToStep(1)">Back</button>
                <button class="btn-next" onclick="goToStep(3)">Review Order</button>
            </div>
        </div>
    `;
}

function createCreditCardForm() {
    return `
        <div class="form-grid" style="margin-top: 20px;">
            <div class="form-group">
                <label>Card Number</label>
                <input type="text" id="card-number" placeholder="1234 5678 9012 3456" maxlength="19">
            </div>
            <div class="form-group">
                <label>Expiry Date</label>
                <input type="text" id="expiry-date" placeholder="MM/YY" maxlength="5">
            </div>
            <div class="form-group">
                <label>CVC</label>
                <input type="text" id="cvc" placeholder="123" maxlength="3">
            </div>
            <div class="form-group">
                <label>Cardholder Name</label>
                <input type="text" id="card-name" placeholder="John Doe">
            </div>
        </div>
    `;
}

function createConfirmationStep() {
    const deliveryDate = document.getElementById('delivery-date')?.value || '';
    
    return `
        <div class="checkout-step-content">
            <div class="form-section">
                <h3>Confirm Your Order</h3>
                
                <div class="confirmation-details">
                    <h4>Delivery Details</h4>
                    <p><strong>Name:</strong> ${document.getElementById('full-name')?.value || ''}</p>
                    <p><strong>Phone:</strong> ${document.getElementById('phone')?.value || ''}</p>
                    <p><strong>Address:</strong> ${document.getElementById('address')?.value || ''}</p>
                    <p><strong>Delivery Date:</strong> ${deliveryDate}</p>
                    <p><strong>Instructions:</strong> ${document.getElementById('notes')?.value || 'None'}</p>
                    
                    <h4>Payment Method</h4>
                    <p>${getPaymentMethodName(orderData.payment)}</p>
                    
                    <h4>Order Items</h4>
                    <div class="order-items-confirm">
                        ${(window.cartItems || []).map(item => {
                            const price = parseFloat(item.price) || 0;
                            const quantity = parseInt(item.quantity) || 1;
                            return `
                                <div class="confirm-item">
                                    <span>${item.name} x ${quantity}</span>
                                    <span>$${(quantity * price).toFixed(2)}</span>
                                </div>
                            `;
                        }).join('')}
                    </div>
                    
                    <div class="confirm-total">
                        <strong>Total Amount:</strong>
                        <strong>$${orderData.total.toFixed(2)}</strong>
                    </div>
                </div>
            </div>
            
            <div class="checkout-actions">
                <button class="btn-prev" onclick="goToStep(2)">Back</button>
                <button class="btn-next" onclick="placeOrder()">
                    <i class="fas fa-check"></i> Place Order
                </button>
            </div>
        </div>
    `;
}

// Helper functions
function getTomorrowDate() {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
}

function getPaymentMethodName(method) {
    switch(method) {
        case 'credit_card': return 'Credit Card';
        case 'paypal': return 'PayPal';
        case 'cod': return 'Cash on Delivery';
        default: return method;
    }
}

function selectPayment(method) {
    orderData.payment = method;
    loadCheckoutStep(2);
}

function goToStep(step) {
    if (step === 2) {
        // Validate delivery form
        const name = document.getElementById('full-name')?.value;
        const phone = document.getElementById('phone')?.value;
        const address = document.getElementById('address')?.value;
        const date = document.getElementById('delivery-date')?.value;
        
        if (!name || !phone || !address || !date) {
            showMessage('Please fill all required fields', 'error');
            return;
        }
        
        // Save delivery data
        orderData.name = name;
        orderData.phone = phone;
        orderData.address = address;
        orderData.deliveryDate = date;
        orderData.notes = document.getElementById('notes')?.value || '';
    }
    
    currentStep = step;
    loadCheckoutStep(step);
}

function cancelCheckout() {
    const modal = document.getElementById('checkout-modal');
    if (modal) {
        modal.style.display = 'none';
    }
    currentStep = 1;
}

// Place order
async function placeOrder() {
    try {
        showLoading(true);
        
        // Create order
        const orderResponse = await apiCall('orders.php?action=create', {
            method: 'POST',
            body: JSON.stringify({
                user_id: currentUser.id,
                delivery_address: orderData.address,
                customer_notes: orderData.notes,
                total_amount: orderData.total,
                payment_method: orderData.payment,
                delivery_date: orderData.deliveryDate
            })
        });
        
        // Clear cart after successful order
        await apiCall('cart.php?action=clear', {
            method: 'POST',
            body: JSON.stringify({
                user_id: currentUser.id
            })
        });
        
        showLoading(false);
        
        // Close checkout modal
        cancelCheckout();
        
        // Show success modal
        showSuccessModal(orderResponse.data || {});
        
        // Update cart
        window.cartItems = [];
        displayCart();
        updateSummary();
        updateCartCount();
        
    } catch (error) {
        showLoading(false);
        console.error('Error placing order:', error);
        showMessage('Failed to place order. Please try again.', 'error');
    }
}

function showSuccessModal(orderData) {
    const modal = document.getElementById('success-modal');
    const details = document.getElementById('success-details');
    
    if (modal && details) {
        const orderId = orderData.order_id || Math.floor(Math.random() * 1000000);
        
        details.innerHTML = `
            <p><strong>Order ID:</strong> #${orderId}</p>
            <p><strong>Order Date:</strong> ${new Date().toLocaleDateString()}</p>
            <p><strong>Delivery Date:</strong> ${orderData.deliveryDate || 'Tomorrow'}</p>
            <p><strong>Total Amount:</strong> $${(orderData.total || 0).toFixed(2)}</p>
            <p><strong>Payment Method:</strong> ${getPaymentMethodName(orderData.payment)}</p>
        `;
        
        modal.style.display = 'block';
    }
}

// Setup event listeners
function setupCartEvents() {
    // Close modals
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
    
    // Delivery option changes
    document.querySelectorAll('input[name="delivery"]').forEach(radio => {
        radio.addEventListener('change', function() {
            orderData.delivery = this.value;
            updateSummary();
        });
    });
    
    // Discount code enter key
    const discountCode = document.getElementById('discount-code');
    if (discountCode) {
        discountCode.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                applyDiscount();
            }
        });
    }
}

// API call helper - Use existing one from script.js instead of creating duplicate
// async function apiCall(endpoint, options = {}) {
//     try {
//         const response = await fetch(`${API_BASE}/${endpoint}`, {
//             headers: {
//                 'Content-Type': 'application/json',
//                 ...options.headers
//             },
//             ...options
//         });
        
//         const data = await response.json();
        
//         if (!data.success) {
//             throw new Error(data.message);
//         }
        
//         return data;
//     } catch (error) {
//         console.error(`API Error (${endpoint}):`, error);
//         throw error;
//     }
// }

// Show loading - Use existing one from script.js
function showLoading(show) {
    const loading = document.getElementById('loading');
    if (loading) {
        loading.style.display = show ? 'flex' : 'none';
    }
}

// Show message - FIXED VERSION (avoid recursion)
function showMessage(message, type = 'info') {
    // Always use the window.showMessage function if it exists
    if (typeof window.showMessage === 'function' && window.showMessage !== showMessage) {
        window.showMessage(message, type);
        return;
    }
    
    // Fallback implementation - only create if window.showMessage doesn't exist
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
        background: ${type === 'success' ? '#4CAF50' : type === 'error' ? '#f44336' : '#2196F3'};
        z-index: 4000;
        animation: slideIn 0.3s ease;
    `;
    
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// Update cart count - Use existing one from script.js
function updateCartCount() {
    const count = (window.cartItems || []).reduce((sum, item) => sum + parseInt(item.quantity || 0), 0);
    const cartCount = document.getElementById('cart-count');
    if (cartCount) {
        cartCount.textContent = count;
    }
}