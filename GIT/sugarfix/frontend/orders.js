// orders.js - Orders Management

// Orders data
let orders = [];
let filteredOrders = [];
let currentPage = 1;
const ordersPerPage = 10;
let currentOrderDetails = null;

// Initialize orders page
document.addEventListener('DOMContentLoaded', function () {
    if (window.location.pathname.includes('orders.html')) {
        initializeOrdersPage();
    }
});

async function initializeOrdersPage() {
    if (!currentUser) {
        showMessage('Please login to view your orders', 'error');
        setTimeout(() => window.location.href = 'index.html', 1500);
        return;
    }

    await loadOrders();
    setupOrdersEvents();
    loadRecommendations();
    setupUserMenu();
}

function setupUserMenu() {
    if (currentUser) {
        document.getElementById('username-text').textContent = currentUser.full_name || currentUser.username;
        document.getElementById('user-menu').style.display = 'block';
        document.getElementById('auth-buttons').style.display = 'none';
    }
}

// Load orders from API
async function loadOrders() {
    try {
        showOrdersLoading(true);

        // FIX: Changed from 'get_user_orders' to 'user_orders'
        const response = await apiCall(`orders.php?action=user_orders&user_id=${currentUser.id}`);

        if (response.success && response.data) {
            orders = response.data.map(order => ({
                ...order,
                order_date: formatDate(order.order_date || order.created_at),
                delivery_date: formatDate(order.delivery_date),
                total_amount: parseFloat(order.total_amount) || 0,
                status: order.status?.toLowerCase() || 'pending',
                order_id: order.id || order.order_id // Use id field if order_id doesn't exist
            }));

            updateStats();
            filterOrders();
            displayOrders();
        } else {
            throw new Error(response.message || 'Failed to load orders');
        }

        showOrdersLoading(false);
    } catch (error) {
        showOrdersLoading(false);
        console.error('Error loading orders:', error);
        showMessage('Failed to load orders. Please try again.', 'error');
        orders = [];
        filterOrders();
        displayOrders();
    }
}

function showOrdersLoading(show) {
    const loading = document.querySelector('.loading-orders');
    const ordersList = document.getElementById('orders-list');

    if (loading) loading.style.display = show ? 'block' : 'none';
    if (ordersList) ordersList.style.display = show ? 'none' : 'block';
}

function formatDate(dateString) {
    if (!dateString) return 'N/A';

    try {
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return dateString;

        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    } catch (error) {
        return dateString;
    }
}

// Update statistics
function updateStats() {
    const pending = orders.filter(o => o.status === 'pending').length;
    const processing = orders.filter(o => o.status === 'processing').length;
    const completed = orders.filter(o => o.status === 'delivered' || o.status === 'completed').length;

    document.getElementById('pending-count').textContent = pending;
    document.getElementById('processing-count').textContent = processing;
    document.getElementById('completed-count').textContent = completed;
    document.getElementById('total-orders').textContent = orders.length;
}

// Filter and sort orders
function filterOrders() {
    const statusFilter = document.getElementById('status-filter').value;
    const dateFilter = document.getElementById('date-filter').value;
    const searchTerm = document.getElementById('order-search').value.toLowerCase();
    const sortBy = document.getElementById('sort-orders').value;

    // Apply filters
    filteredOrders = orders.filter(order => {
        // Status filter
        if (statusFilter !== 'all' && order.status !== statusFilter) {
            return false;
        }

        // Date filter
        if (dateFilter !== 'all') {
            const orderDate = new Date(order.created_at || order.order_date);
            const now = new Date();

            switch (dateFilter) {
                case 'today':
                    if (!isSameDay(orderDate, now)) return false;
                    break;
                case 'week':
                    if (!isSameWeek(orderDate, now)) return false;
                    break;
                case 'month':
                    if (!isSameMonth(orderDate, now)) return false;
                    break;
                case '3months':
                    const threeMonthsAgo = new Date();
                    threeMonthsAgo.setMonth(now.getMonth() - 3);
                    if (orderDate < threeMonthsAgo) return false;
                    break;
                case 'year':
                    if (!isSameYear(orderDate, now)) return false;
                    break;
            }
        }

        // Search filter
        if (searchTerm && !order.order_id.toString().includes(searchTerm)) {
            return false;
        }

        return true;
    });

    // Sort orders
    filteredOrders.sort((a, b) => {
        const dateA = new Date(a.created_at || a.order_date);
        const dateB = new Date(b.created_at || b.order_date);

        switch (sortBy) {
            case 'newest':
                return dateB - dateA;
            case 'oldest':
                return dateA - dateB;
            case 'price-high':
                return b.total_amount - a.total_amount;
            case 'price-low':
                return a.total_amount - b.total_amount;
            default:
                return dateB - dateA;
        }
    });
}

function isSameDay(date1, date2) {
    return date1.getDate() === date2.getDate() &&
        date1.getMonth() === date2.getMonth() &&
        date1.getFullYear() === date2.getFullYear();
}

function isSameWeek(date1, date2) {
    const oneWeekAgo = new Date(date2);
    oneWeekAgo.setDate(date2.getDate() - 7);
    return date1 >= oneWeekAgo;
}

function isSameMonth(date1, date2) {
    return date1.getMonth() === date2.getMonth() &&
        date1.getFullYear() === date2.getFullYear();
}

function isSameYear(date1, date2) {
    return date1.getFullYear() === date2.getFullYear();
}

// Display orders
function displayOrders() {
    const ordersList = document.getElementById('orders-list');
    const noOrders = document.getElementById('no-orders');
    const pagination = document.getElementById('pagination');

    if (!filteredOrders || filteredOrders.length === 0) {
        ordersList.innerHTML = '';
        ordersList.style.display = 'none';
        noOrders.style.display = 'block';
        pagination.style.display = 'none';
        return;
    }

    noOrders.style.display = 'none';
    ordersList.style.display = 'flex';

    // Calculate pagination
    const totalPages = Math.ceil(filteredOrders.length / ordersPerPage);
    const startIndex = (currentPage - 1) * ordersPerPage;
    const endIndex = startIndex + ordersPerPage;
    const pageOrders = filteredOrders.slice(startIndex, endIndex);

    // Display orders
    ordersList.innerHTML = pageOrders.map(order => createOrderCard(order)).join('');

    // Update pagination
    updatePagination(totalPages);
}

function createOrderCard(order) {
    const statusClass = `status-${order.status}`;
    const statusText = order.status.charAt(0).toUpperCase() + order.status.slice(1);

    // Generate items preview (limit to 3 items)
    const itemsPreview = order.items?.slice(0, 3).map(item => `
        <div class="order-item-preview">
            <div class="item-image">
                ${item.image_url ?
            `<img src="${item.image_url}" alt="${item.name}" onerror="this.src='images/cake-placeholder.jpg'">` :
            `<i class="fas fa-birthday-cake"></i>`
        }
            </div>
            <div class="item-info">
                <h4>${item.name}</h4>
                <div class="item-quantity-price">
                    ${item.quantity || 1} × $${(parseFloat(item.price) || 0).toFixed(2)}
                </div>
            </div>
        </div>
    `).join('') || '';

    const extraItems = order.items?.length > 3 ?
        `<div class="order-item-preview">
            <div class="item-image">
                <i class="fas fa-ellipsis-h"></i>
            </div>
            <div class="item-info">
                <h4>+${order.items.length - 3} more items</h4>
            </div>
        </div>` : '';

    return `
        <div class="order-card" onclick="viewOrderDetails('${order.order_id}')">
            <div class="order-card-header">
                <div class="order-id-date">
                    <span class="order-id">Order #${order.order_id}</span>
                    <span class="order-date">${order.order_date}</span>
                </div>
                <div class="order-status">
                    <span class="order-total">$${order.total_amount.toFixed(2)}</span>
                    <span class="status-badge ${statusClass}">${statusText}</span>
                </div>
            </div>
            
            <div class="order-items-preview">
                ${itemsPreview}
                ${extraItems}
            </div>
            
            <div class="order-card-footer">
                <div class="order-delivery-info">
                    <i class="fas fa-truck"></i>
                    Delivery: ${order.delivery_date}
                </div>
                <div class="order-actions-buttons">
                    <button class="btn-view-details" onclick="event.stopPropagation(); viewOrderDetails('${order.order_id}')">
                        <i class="fas fa-eye"></i> View Details
                    </button>
                    <button class="btn-track-order" onclick="event.stopPropagation(); trackOrder('${order.order_id}')">
                        <i class="fas fa-map-marker-alt"></i> Track Order
                    </button>
                </div>
            </div>
        </div>
    `;
}

// Pagination
function updatePagination(totalPages) {
    const pagination = document.getElementById('pagination');
    const pageNumbers = document.getElementById('page-numbers');

    if (totalPages <= 1) {
        pagination.style.display = 'none';
        return;
    }

    pagination.style.display = 'flex';

    // Create page numbers
    let pageHtml = '';
    for (let i = 1; i <= totalPages; i++) {
        pageHtml += `
            <div class="page-number ${i === currentPage ? 'active' : ''}" onclick="goToPage(${i})">
                ${i}
            </div>
        `;
    }

    pageNumbers.innerHTML = pageHtml;

    // Update button states
    const prevBtn = document.querySelector('.prev-btn');
    const nextBtn = document.querySelector('.next-btn');

    prevBtn.disabled = currentPage === 1;
    nextBtn.disabled = currentPage === totalPages;
}

function goToPage(page) {
    currentPage = page;
    displayOrders();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function loadPrevPage() {
    if (currentPage > 1) {
        goToPage(currentPage - 1);
    }
}

function loadNextPage() {
    const totalPages = Math.ceil(filteredOrders.length / ordersPerPage);
    if (currentPage < totalPages) {
        goToPage(currentPage + 1);
    }
}

// View order details
async function viewOrderDetails(orderId) {
    try {
        // First try to find the order in our loaded orders
        let order = orders.find(o => o.order_id == orderId || o.id == orderId);

        // If not found, try to fetch from API
        if (!order) {
            showLoading(true);
            const response = await apiCall(`orders.php?action=details&order_id=${orderId}&user_id=${currentUser.id}`);
            showLoading(false);

            if (response.success && response.data) {
                order = response.data;
                // Format the order
                order.order_date = formatDate(order.order_date || order.created_at);
                order.delivery_date = formatDate(order.delivery_date);
                order.total_amount = parseFloat(order.total_amount) || 0;
                order.status = order.status?.toLowerCase() || 'pending';
                order.order_id = order.id || order.order_id;

                // Add to orders array if not already there
                if (!orders.find(o => o.id == orderId || o.order_id == orderId)) {
                    orders.push(order);
                }
            } else {
                throw new Error(response.message || 'Order not found');
            }
        }

        currentOrderDetails = order;

        // Update modal content
        const displayOrderId = order.id || order.order_id;
        document.getElementById('detail-order-id').textContent = `#${displayOrderId}`;
        document.getElementById('detail-status').textContent = order.status.charAt(0).toUpperCase() + order.status.slice(1);
        document.getElementById('detail-status').className = `status-badge status-${order.status}`;
        document.getElementById('detail-order-date').textContent = order.order_date || 'N/A';
        document.getElementById('detail-total').textContent = `$${order.total_amount.toFixed(2)}`;

        // Customer info - Check if these fields exist in your database
        document.getElementById('detail-customer-name').textContent = order.customer_name || order.full_name || currentUser.full_name;
        document.getElementById('detail-customer-email').textContent = order.customer_email || order.email || currentUser.email;
        document.getElementById('detail-customer-phone').textContent = order.customer_phone || order.phone || currentUser.phone;

        // Delivery info
        document.getElementById('detail-delivery-address').textContent = order.delivery_address || 'N/A';
        document.getElementById('detail-delivery-city').textContent = order.city || 'N/A';
        document.getElementById('detail-postal-code').textContent = order.postal_code || 'N/A';
        document.getElementById('detail-delivery-date').textContent = order.delivery_date || 'N/A';
        document.getElementById('detail-delivery-time').textContent = order.delivery_time || 'Anytime';

        // Payment info (your database might not have these fields yet)
        const paymentMethod = order.payment_method || 'cod';
        document.getElementById('detail-payment-method').textContent =
            paymentMethod === 'cod' ? 'Cash on Delivery' :
                paymentMethod === 'card' ? 'Credit/Debit Card' :
                    paymentMethod === 'online' ? 'Online Banking' : paymentMethod;

        const paymentStatus = order.payment_status || 'pending';
        document.getElementById('detail-payment-status').textContent =
            paymentStatus === 'paid' ? 'Paid' : 'Pending';
        document.getElementById('detail-payment-status').className =
            `payment-status ${paymentStatus === 'paid' ? 'paid' : 'pending'}`;

        document.getElementById('detail-transaction-id').textContent =
            order.transaction_id || 'N/A';

        // Order items
        const itemsList = document.getElementById('detail-items-list');
        if (order.items && Array.isArray(order.items)) {
            itemsList.innerHTML = order.items.map(item => `
                <div class="table-row">
                    <div class="table-col product">
                        ${item.image_url ?
                    `<img src="${item.image_url}" alt="${item.name}" onerror="this.src='images/cake-placeholder.jpg'">` :
                    `<i class="fas fa-birthday-cake"></i>`
                }
                        <span>${item.name || 'Product'}</span>
                    </div>
                    <div class="table-col price">$${(parseFloat(item.price) || 0).toFixed(2)}</div>
                    <div class="table-col quantity">${item.quantity || 1}</div>
                    <div class="table-col total">
                        $${((parseFloat(item.price) || 0) * (item.quantity || 1)).toFixed(2)}
                    </div>
                </div>
            `).join('');
        } else {
            itemsList.innerHTML = `
                <div class="table-row">
                    <div class="table-col product">
                        <i class="fas fa-birthday-cake"></i>
                        <span>No items available</span>
                    </div>
                    <div class="table-col price">$0.00</div>
                    <div class="table-col quantity">0</div>
                    <div class="table-col total">$0.00</div>
                </div>
            `;
        }

        // Calculate summary
        let subtotal = order.subtotal;
        if (!subtotal && order.items && Array.isArray(order.items)) {
            subtotal = order.items.reduce((sum, item) =>
                sum + (parseFloat(item.price) || 0) * (item.quantity || 1), 0);
        }
        subtotal = subtotal || 0;

        const deliveryFee = order.delivery_fee || 5.00;
        const tax = order.tax || subtotal * 0.1;
        const total = order.total_amount || subtotal + deliveryFee + tax;

        document.getElementById('detail-subtotal').textContent = `$${subtotal.toFixed(2)}`;
        document.getElementById('detail-delivery-fee').textContent = `$${deliveryFee.toFixed(2)}`;
        document.getElementById('detail-tax').textContent = `$${tax.toFixed(2)}`;
        document.getElementById('detail-grand-total').textContent = `$${total.toFixed(2)}`;

        // Special instructions
        document.getElementById('detail-instructions').textContent =
            order.customer_notes || order.special_instructions || 'No special instructions provided.';

        // Show/hide cancel button
        const cancelBtn = document.getElementById('cancel-order-btn');
        if (order.status === 'pending' || order.status === 'confirmed' || order.status === 'preparing') {
            cancelBtn.style.display = 'block';
            cancelBtn.onclick = cancelOrder;
        } else {
            cancelBtn.style.display = 'none';
        }

        // Show modal
        const modal = document.getElementById('order-details-modal');
        modal.style.display = 'block';

    } catch (error) {
        console.error('Error viewing order details:', error);
        showMessage('Failed to load order details', 'error');
    }
}

// Track order
function trackOrder(orderId) {
    const order = orders.find(o => o.order_id == orderId);
    if (!order) {
        showMessage('Order not found', 'error');
        return;
    }

    // Update tracking modal
    document.getElementById('tracking-order-id').textContent = order.order_id;
    document.getElementById('tracking-customer').textContent = order.customer_name || currentUser.full_name;
    document.getElementById('tracking-phone').textContent = order.customer_phone || currentUser.phone;
    document.getElementById('tracking-address').textContent = order.delivery_address || 'N/A';
    document.getElementById('tracking-delivery-date').textContent = order.delivery_date || 'N/A';
    document.getElementById('tracking-delivery-time').textContent = order.delivery_time || 'Anytime';

    // Update progress steps based on status
    const steps = document.querySelectorAll('.tracking-progress .progress-step');
    steps.forEach(step => step.classList.remove('active'));

    let activeStep = 1;
    switch (order.status) {
        case 'processing':
            activeStep = 2;
            break;
        case 'preparing':
            activeStep = 3;
            break;
        case 'shipped':
            activeStep = 4;
            break;
        case 'delivered':
        case 'completed':
            activeStep = 5;
            break;
    }

    for (let i = 1; i <= activeStep; i++) {
        const step = document.querySelector(`.tracking-progress .progress-step:nth-child(${i})`);
        if (step) step.classList.add('active');
    }

    // Update dates
    const orderDate = new Date(order.created_at || order.order_date);
    document.getElementById('step-date-1').textContent = formatDate(orderDate);

    // Update items list
    const itemsList = document.getElementById('tracking-items-list');
    if (order.items && Array.isArray(order.items)) {
        itemsList.innerHTML = order.items.map(item => `
            <div class="tracking-item">
                <div class="item-image-small">
                    ${item.image_url ?
                `<img src="${item.image_url}" alt="${item.name}" onerror="this.src='images/cake-placeholder.jpg'">` :
                `<i class="fas fa-birthday-cake"></i>`
            }
                </div>
                <div class="item-details-small">
                    <h4>${item.name}</h4>
                    <div class="item-quantity">
                        Quantity: ${item.quantity || 1}
                    </div>
                </div>
            </div>
        `).join('');
    }

    // Show tracking modal
    const modal = document.getElementById('tracking-modal');
    modal.style.display = 'block';
}

// Cancel order
async function cancelOrder() {
    if (!currentOrderDetails) return;

    if (!confirm('Are you sure you want to cancel this order?')) {
        return;
    }

    try {
        showLoading(true);

        const response = await apiCall('orders.php?action=cancel', {
            method: 'POST',
            body: JSON.stringify({
                order_id: currentOrderDetails.order_id,
                user_id: currentUser.id
            })
        });

        if (response.success) {
            // Update local order status
            const orderIndex = orders.findIndex(o => o.order_id == currentOrderDetails.order_id);
            if (orderIndex !== -1) {
                orders[orderIndex].status = 'cancelled';
                updateStats();
                filterOrders();
                displayOrders();
            }

            // Close modal
            const modal = document.getElementById('order-details-modal');
            modal.style.display = 'none';

            showMessage('Order cancelled successfully', 'success');
        } else {
            throw new Error(response.message);
        }

    } catch (error) {
        console.error('Error cancelling order:', error);
        showMessage(error.message || 'Failed to cancel order', 'error');
    } finally {
        showLoading(false);
    }
}

// Print order invoice
function printOrder() {
    if (!currentOrderDetails) return;

    const invoiceContent = `
        <div style="font-family: Arial, sans-serif; padding: 20px; max-width: 800px; margin: 0 auto;">
            <div style="text-align: center; margin-bottom: 30px;">
                <h1 style="color: #e91e63; margin: 0;">Sugarfix</h1>
                <p style="color: #666;">Delicious Handcrafted Cakes</p>
                <p style="color: #666;">123 Cake Street, Colombo</p>
                <p style="color: #666;">Phone: +94 77 123 4567</p>
            </div>
            
            <div style="margin-bottom: 30px;">
                <h2 style="color: #333; border-bottom: 2px solid #e91e63; padding-bottom: 10px;">
                    INVOICE #${currentOrderDetails.order_id}
                </h2>
                <div style="display: flex; justify-content: space-between; margin-top: 20px;">
                    <div>
                        <h3 style="margin: 0 0 10px 0; color: #333;">Bill To:</h3>
                        <p style="margin: 5px 0; color: #666;">
                            ${currentOrderDetails.customer_name || currentUser.full_name}<br>
                            ${currentOrderDetails.delivery_address || 'N/A'}<br>
                            Phone: ${currentOrderDetails.customer_phone || currentUser.phone}
                        </p>
                    </div>
                    <div style="text-align: right;">
                        <p style="margin: 5px 0; color: #666;">
                            <strong>Invoice Date:</strong> ${new Date().toLocaleDateString()}<br>
                            <strong>Order Date:</strong> ${currentOrderDetails.order_date}<br>
                            <strong>Status:</strong> ${currentOrderDetails.status}
                        </p>
                    </div>
                </div>
            </div>
            
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px;">
                <thead>
                    <tr style="background: #f8f9fa;">
                        <th style="text-align: left; padding: 15px; border: 1px solid #ddd;">Product</th>
                        <th style="text-align: right; padding: 15px; border: 1px solid #ddd;">Price</th>
                        <th style="text-align: center; padding: 15px; border: 1px solid #ddd;">Qty</th>
                        <th style="text-align: right; padding: 15px; border: 1px solid #ddd;">Total</th>
                    </tr>
                </thead>
                <tbody>
                    ${(currentOrderDetails.items || []).map(item => `
                        <tr>
                            <td style="padding: 15px; border: 1px solid #ddd;">${item.name}</td>
                            <td style="padding: 15px; border: 1px solid #ddd; text-align: right;">
                                $${(parseFloat(item.price) || 0).toFixed(2)}
                            </td>
                            <td style="padding: 15px; border: 1px solid #ddd; text-align: center;">
                                ${item.quantity || 1}
                            </td>
                            <td style="padding: 15px; border: 1px solid #ddd; text-align: right;">
                                $${((parseFloat(item.price) || 0) * (item.quantity || 1)).toFixed(2)}
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
            
            <div style="float: right; width: 300px;">
                <div style="background: #f8f9fa; padding: 20px; border-radius: 5px;">
                    <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
                        <span>Subtotal:</span>
                        <span>$${((currentOrderDetails.subtotal) || 0).toFixed(2)}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
                        <span>Delivery Fee:</span>
                        <span>$${(currentOrderDetails.delivery_fee || 5.00).toFixed(2)}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; margin-bottom: 20px;">
                        <span>Tax:</span>
                        <span>$${(currentOrderDetails.tax || 0).toFixed(2)}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; font-weight: bold; font-size: 1.2em; border-top: 2px solid #ddd; padding-top: 10px;">
                        <span>Total:</span>
                        <span>$${(currentOrderDetails.total_amount || 0).toFixed(2)}</span>
                    </div>
                </div>
            </div>
            
            <div style="clear: both; margin-top: 50px; padding-top: 20px; border-top: 1px solid #ddd;">
                <p style="color: #666; font-size: 0.9em;">
                    Thank you for your order!<br>
                    If you have any questions, please contact us at info@sugarfix.com
                </p>
            </div>
        </div>
    `;

    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
        <html>
            <head>
                <title>Invoice #${currentOrderDetails.order_id} - Sugarfix</title>
                <style>
                    @media print {
                        @page { margin: 0; }
                        body { margin: 1.6cm; }
                    }
                </style>
            </head>
            <body>
                ${invoiceContent}
                <script>
                    window.onload = function() {
                        window.print();
                        setTimeout(function() {
                            window.close();
                        }, 1000);
                    };
                </script>
            </body>
        </html>
    `);
    printWindow.document.close();
}

// Reorder functionality
async function reorder() {
    if (!currentOrderDetails) return;

    if (!confirm('Add all items from this order to your cart?')) {
        return;
    }

    try {
        showLoading(true);

        // Add each item to cart
        if (currentOrderDetails.items && Array.isArray(currentOrderDetails.items)) {
            for (const item of currentOrderDetails.items) {
                await apiCall('cart.php?action=add', {
                    method: 'POST',
                    body: JSON.stringify({
                        user_id: currentUser.id,
                        product_id: item.product_id,
                        quantity: item.quantity || 1
                    })
                });
            }
        }

        showLoading(false);
        showMessage('All items added to cart!', 'success');

        // Redirect to cart page
        setTimeout(() => {
            window.location.href = 'cart.html';
        }, 1500);

    } catch (error) {
        showLoading(false);
        console.error('Error reordering:', error);
        showMessage('Failed to add items to cart', 'error');
    }
}

// Load recommendations
async function loadRecommendations() {
    try {
        const response = await apiCall('products.php?action=get_all&limit=4');
        const grid = document.getElementById('recommendations-grid');

        if (grid && response.data) {
            const recommendations = response.data.slice(0, 4);
            grid.innerHTML = recommendations.map(product => {
                const price = parseFloat(product.price) || 0;
                return `
                    <div class="recommendation-card">
                        <i class="fas fa-birthday-cake"></i>
                        <h4>${product.name}</h4>
                        <div class="recommendation-price">$${price.toFixed(2)}</div>
                        <button class="btn-add-cart-small" onclick="addToCartFromOrders(${product.id})">
                            Add to Cart
                        </button>
                    </div>
                `;
            }).join('');
        }
    } catch (error) {
        console.error('Error loading recommendations:', error);
    }
}

async function addToCartFromOrders(productId) {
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

        showMessage('Product added to cart!', 'success');
    } catch (error) {
        console.error('Error adding to cart:', error);
        showMessage('Failed to add to cart', 'error');
    }
}

// Setup event listeners
function setupOrdersEvents() {
    // Close modals
    document.querySelectorAll('.close').forEach(closeBtn => {
        closeBtn.addEventListener('click', function () {
            this.closest('.modal').style.display = 'none';
        });
    });

    // Close modals when clicking outside
    window.addEventListener('click', function (event) {
        if (event.target.classList.contains('modal')) {
            event.target.style.display = 'none';
        }
    });

    // Filter changes
    document.getElementById('status-filter').addEventListener('change', () => {
        currentPage = 1;
        filterOrders();
        displayOrders();
    });

    document.getElementById('date-filter').addEventListener('change', () => {
        currentPage = 1;
        filterOrders();
        displayOrders();
    });

    document.getElementById('sort-orders').addEventListener('change', () => {
        currentPage = 1;
        filterOrders();
        displayOrders();
    });

    // Search input
    const searchInput = document.getElementById('order-search');
    let searchTimeout;
    searchInput.addEventListener('input', () => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            currentPage = 1;
            filterOrders();
            displayOrders();
        }, 300);
    });

    // Cancel order button
    document.getElementById('cancel-order-btn').addEventListener('click', cancelOrder);

    // Live chat (placeholder)
    window.openLiveChat = function () {
        showMessage('Live chat feature coming soon!', 'info');
    };
}

// Show loading
function showLoading(show) {
    const loading = document.getElementById('loading');
    if (loading) {
        loading.style.display = show ? 'flex' : 'none';
    }
}