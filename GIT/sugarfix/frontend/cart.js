// cart.js - Enhanced Cart Functionality

// Cart page specific variables
let currentCheckoutStep = 1;
let orderData = {
    delivery: 'standard',
    payment: 'cod',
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
    prefillUserData();
}

function prefillUserData() {
    // Prefill user data for checkout form
    if (currentUser) {
        setTimeout(() => {
            const nameInput = document.getElementById('checkout-name');
            const emailInput = document.getElementById('checkout-email');
            const phoneInput = document.getElementById('checkout-phone');
            const addressInput = document.getElementById('checkout-address');
            
            if (nameInput) nameInput.value = currentUser.full_name || '';
            if (emailInput) emailInput.value = currentUser.email || '';
            if (phoneInput) phoneInput.value = currentUser.phone || '';
            if (addressInput) addressInput.value = currentUser.address || '';
        }, 500);
    }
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
    const total = subtotal + deliveryFee + tax;
    
    // Update summary elements
    const subtotalEl = document.getElementById('subtotal');
    const deliveryFeeEl = document.getElementById('delivery-fee');
    const taxEl = document.getElementById('tax');
    const totalEl = document.getElementById('total-amount');
    const checkoutBtn = document.getElementById('checkout-btn');
    
    if (subtotalEl) subtotalEl.textContent = `$${subtotal.toFixed(2)}`;
    if (deliveryFeeEl) deliveryFeeEl.textContent = `$${deliveryFee.toFixed(2)}`;
    if (taxEl) taxEl.textContent = `$${tax.toFixed(2)}`;
    if (totalEl) totalEl.textContent = `$${total.toFixed(2)}`;
    
    // Enable/disable checkout button
    if (checkoutBtn) {
        checkoutBtn.disabled = !window.cartItems || window.cartItems.length === 0;
    }
    
    // Store in order data
    orderData.subtotal = subtotal;
    orderData.deliveryFee = deliveryFee;
    orderData.tax = tax;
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

// Load recommendations
async function loadRecommendations() {
    try {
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

// Load recently viewed
function loadRecentlyViewed() {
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

// ================ SIMPLIFIED CHECKOUT FUNCTIONS ================

function showCheckoutModal() {
    if (!window.cartItems || window.cartItems.length === 0) {
        showMessage('Your cart is empty', 'error');
        return;
    }
    
    if (!currentUser) {
        showMessage('Please login to checkout', 'error');
        showLogin();
        return;
    }
    
    currentCheckoutStep = 1;
    updateCheckoutProgress();
    updateCheckoutSummary();
    showStep(currentCheckoutStep);
    
    // Set minimum delivery date to tomorrow
    const deliveryDateInput = document.getElementById('delivery-date');
    if (deliveryDateInput) {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        deliveryDateInput.min = tomorrow.toISOString().split('T')[0];
        deliveryDateInput.value = tomorrow.toISOString().split('T')[0];
    }
    
    const modal = document.getElementById('checkout-modal');
    if (modal) {
        modal.style.display = 'block';
    }
}

function updateCheckoutProgress() {
    document.querySelectorAll('.progress-step').forEach((step, index) => {
        step.classList.remove('active');
        if (index + 1 === currentCheckoutStep) {
            step.classList.add('active');
        }
    });
}

function showStep(stepNumber) {
    document.querySelectorAll('.form-step').forEach(step => {
        step.classList.remove('active');
        if (parseInt(step.dataset.step) === stepNumber) {
            step.classList.add('active');
        }
    });
}

function nextCheckoutStep() {
    const currentStepEl = document.querySelector(`.form-step[data-step="${currentCheckoutStep}"]`);
    const inputs = currentStepEl.querySelectorAll('[required]');
    let isValid = true;
    
    // Validate required fields
    inputs.forEach(input => {
        if (!input.value.trim()) {
            input.style.borderColor = '#f44336';
            isValid = false;
        } else {
            input.style.borderColor = '#e0e0e0';
        }
    });
    
    if (!isValid) {
        showMessage('Please fill all required fields', 'error');
        return;
    }
    
    // Save step data
    saveCheckoutStep(currentCheckoutStep);
    
    // Move to next step
    if (currentCheckoutStep < 3) {
        currentCheckoutStep++;
        updateCheckoutProgress();
        showStep(currentCheckoutStep);
        
        // Scroll to top of step
        const modalContent = document.querySelector('.simple-checkout-modal');
        if (modalContent) {
            modalContent.scrollTop = 150;
        }
    }
}

function prevCheckoutStep() {
    if (currentCheckoutStep > 1) {
        currentCheckoutStep--;
        updateCheckoutProgress();
        showStep(currentCheckoutStep);
    }
}

function saveCheckoutStep(step) {
    const checkoutData = window.checkoutData || {};
    
    switch(step) {
        case 1:
            checkoutData.name = document.getElementById('checkout-name').value;
            checkoutData.email = document.getElementById('checkout-email').value;
            checkoutData.phone = document.getElementById('checkout-phone').value;
            break;
        case 2:
            checkoutData.address = document.getElementById('checkout-address').value;
            checkoutData.city = document.getElementById('checkout-city').value;
            checkoutData.postal = document.getElementById('checkout-postal').value;
            checkoutData.deliveryTime = document.getElementById('delivery-time').value;
            checkoutData.deliveryDate = document.getElementById('delivery-date').value;
            checkoutData.notes = document.getElementById('checkout-notes').value;
            break;
        case 3:
            const activePayment = document.querySelector('.payment-option.active');
            checkoutData.paymentMethod = activePayment?.dataset.method || 'cod';
            
            // Save card details if card payment is selected
            if (checkoutData.paymentMethod === 'card') {
                checkoutData.cardNumber = document.getElementById('card-number').value;
                checkoutData.expiryDate = document.getElementById('expiry-date').value;
                checkoutData.cvv = document.getElementById('cvv').value;
                checkoutData.cardName = document.getElementById('card-name').value;
            }
            break;
    }
    
    window.checkoutData = checkoutData;
}

function updateCheckoutSummary() {
    const subtotal = window.cartItems.reduce((sum, item) => {
        const price = parseFloat(item.price) || 0;
        const quantity = parseInt(item.quantity) || 1;
        return sum + (quantity * price);
    }, 0);
    
    const deliveryFee = getDeliveryFee();
    const tax = subtotal * 0.1;
    const total = subtotal + deliveryFee + tax;
    
    document.getElementById('summary-subtotal').textContent = `$${subtotal.toFixed(2)}`;
    document.getElementById('summary-delivery').textContent = `$${deliveryFee.toFixed(2)}`;
    document.getElementById('summary-tax').textContent = `$${tax.toFixed(2)}`;
    document.getElementById('summary-total').textContent = `$${total.toFixed(2)}`;
}

function cancelCheckout() {
    const modal = document.getElementById('checkout-modal');
    if (modal) {
        modal.style.display = 'none';
    }
    currentCheckoutStep = 1;
}

// Payment method selection
document.addEventListener('click', function(e) {
    if (e.target.closest('.payment-option')) {
        const paymentOption = e.target.closest('.payment-option');
        const method = paymentOption.dataset.method;
        
        // Update active state
        document.querySelectorAll('.payment-option').forEach(opt => {
            opt.classList.remove('active');
        });
        paymentOption.classList.add('active');
        
        // Show/hide card details
        const cardDetails = document.getElementById('card-details');
        if (cardDetails) {
            if (method === 'card') {
                cardDetails.style.display = 'block';
                // Add required attributes to card fields
                document.getElementById('card-number').required = true;
                document.getElementById('expiry-date').required = true;
                document.getElementById('cvv').required = true;
                document.getElementById('card-name').required = true;
            } else {
                cardDetails.style.display = 'none';
                // Remove required attributes
                document.getElementById('card-number').required = false;
                document.getElementById('expiry-date').required = false;
                document.getElementById('cvv').required = false;
                document.getElementById('card-name').required = false;
            }
        }
        
        // Save payment method
        saveCheckoutStep(3);
    }
});

// Form submission
document.getElementById('checkout-form')?.addEventListener('submit', async function(e) {
    e.preventDefault();
    
    // Validate terms agreement
    const agreeTerms = document.getElementById('agree-terms');
    if (!agreeTerms.checked) {
        showMessage('Please agree to the terms and conditions', 'error');
        agreeTerms.focus();
        return;
    }
    
    // Save final step
    saveCheckoutStep(currentCheckoutStep);
    
    // Get the total from order summary
    const totalAmount = parseFloat(document.getElementById('summary-total').textContent.replace('$', ''));
    
    try {
        showLoading(true);
        
        // Create order data
        const orderData = {
            user_id: currentUser.id,
            items: window.cartItems,
            delivery_address: window.checkoutData.address,
            city: window.checkoutData.city,
            postal_code: window.checkoutData.postal,
            customer_name: window.checkoutData.name,
            customer_email: window.checkoutData.email,
            customer_phone: window.checkoutData.phone,
            delivery_date: window.checkoutData.deliveryDate,
            delivery_time: window.checkoutData.deliveryTime,
            special_instructions: window.checkoutData.notes,
            payment_method: window.checkoutData.paymentMethod,
            total_amount: totalAmount,
            status: 'pending'
        };
        
        // Add card details if card payment
        if (window.checkoutData.paymentMethod === 'card') {
            orderData.card_last_four = window.checkoutData.cardNumber?.slice(-4) || '';
            orderData.payment_status = 'pending';
        }
        
        console.log('Placing order:', orderData); // For debugging
        
        const response = await apiCall('orders.php?action=create', {
            method: 'POST',
            body: JSON.stringify(orderData)
        });
        
        if (response.success) {
            // Clear cart
            await apiCall('cart.php?action=clear', {
                method: 'POST',
                body: JSON.stringify({ user_id: currentUser.id })
            });
            
            // Update UI
            window.cartItems = [];
            displayCart();
            updateSummary();
            updateCartCount();
            
            // Close modal
            cancelCheckout();
            
            // Show success modal
            showOrderSuccess(response.data, orderData);
        } else {
            throw new Error(response.message || 'Failed to place order');
        }
        
    } catch (error) {
        console.error('Order Error:', error);
        showMessage(error.message || 'Failed to place order. Please try again.', 'error');
    } finally {
        showLoading(false);
    }
});

function showOrderSuccess(orderResponse, orderData) {
    const modal = document.getElementById('success-modal');
    const details = document.getElementById('success-details');
    
    if (modal && details) {
        const orderId = orderResponse.order_id || Math.floor(Math.random() * 1000000);
        const deliveryDate = new Date(orderData.deliveryDate).toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
        
        details.innerHTML = `
            <div class="success-order-details">
                <div class="success-row">
                    <i class="fas fa-ticket-alt"></i>
                    <div>
                        <strong>Order Number</strong>
                        <p>#${orderId}</p>
                    </div>
                </div>
                <div class="success-row">
                    <i class="fas fa-calendar-check"></i>
                    <div>
                        <strong>Delivery Date</strong>
                        <p>${deliveryDate}</p>
                    </div>
                </div>
                <div class="success-row">
                    <i class="fas fa-map-marker-alt"></i>
                    <div>
                        <strong>Delivery Address</strong>
                        <p>${orderData.delivery_address.substring(0, 40)}...</p>
                    </div>
                </div>
                <div class="success-row">
                    <i class="fas fa-credit-card"></i>
                    <div>
                        <strong>Payment Method</strong>
                        <p>${getPaymentMethodDisplayName(orderData.payment_method)}</p>
                    </div>
                </div>
                <div class="success-row">
                    <i class="fas fa-receipt"></i>
                    <div>
                        <strong>Total Amount</strong>
                        <p>$${orderData.total_amount.toFixed(2)}</p>
                    </div>
                </div>
            </div>
        `;
        
        modal.style.display = 'block';
    }
}

function getPaymentMethodDisplayName(method) {
    switch(method) {
        case 'cod': return 'Cash on Delivery';
        case 'card': return 'Credit/Debit Card';
        case 'online': return 'Online Banking';
        default: return method;
    }
}

// Setup event listeners
function setupCartEvents() {
    // Close modal buttons
    document.querySelectorAll('.close').forEach(closeBtn => {
        closeBtn.addEventListener('click', function() {
            this.closest('.modal').style.display = 'none';
        });
    });
    
    // Close modal on outside click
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
            updateCheckoutSummary();
        });
    });
    
    // Auto-format card number
    const cardNumberInput = document.getElementById('card-number');
    if (cardNumberInput) {
        cardNumberInput.addEventListener('input', function(e) {
            let value = e.target.value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
            let formattedValue = '';
            for (let i = 0; i < value.length; i++) {
                if (i > 0 && i % 4 === 0) {
                    formattedValue += ' ';
                }
                formattedValue += value[i];
            }
            e.target.value = formattedValue.substring(0, 19);
        });
    }
    
    // Auto-format expiry date
    const expiryInput = document.getElementById('expiry-date');
    if (expiryInput) {
        expiryInput.addEventListener('input', function(e) {
            let value = e.target.value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
            if (value.length >= 2) {
                e.target.value = value.substring(0, 2) + '/' + value.substring(2, 4);
            } else {
                e.target.value = value;
            }
        });
    }
    
    // Restrict CVV to numbers only
    const cvvInput = document.getElementById('cvv');
    if (cvvInput) {
        cvvInput.addEventListener('input', function(e) {
            e.target.value = e.target.value.replace(/\D/g, '').substring(0, 3);
        });
    }
}

// Show loading - Use existing one from script.js
function showLoading(show) {
    const loading = document.getElementById('loading');
    if (loading) {
        loading.style.display = show ? 'flex' : 'none';
    }
}

// Update cart count
function updateCartCount() {
    const count = (window.cartItems || []).reduce((sum, item) => sum + parseInt(item.quantity || 0), 0);
    const cartCount = document.getElementById('cart-count');
    if (cartCount) {
        cartCount.textContent = count;
    }
}