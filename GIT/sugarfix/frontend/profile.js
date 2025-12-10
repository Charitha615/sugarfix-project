// profile.js - User Profile Management

let userProfileData = null;
let userAddresses = [];
let userWishlist = [];
let userOrders = [];

// Initialize profile page
document.addEventListener('DOMContentLoaded', function() {
    if (window.location.pathname.includes('profile.html')) {
        initializeProfilePage();
    }
});

async function initializeProfilePage() {
    if (!currentUser) {
        showMessage('Please login to access your profile', 'error');
        setTimeout(() => window.location.href = 'index.html', 1500);
        return;
    }
    
    await loadUserProfile();
    loadUserOrders();
    loadUserAddresses();
    loadUserWishlist();
    setupProfileEvents();
    setupNavigation();
}

// Load user profile data
async function loadUserProfile() {
    try {
        showLoading(true);
        
        // Since we don't have a profile endpoint, we'll use the current user data
        userProfileData = currentUser;
        
        // Update UI with user data
        updateProfileUI();
        
        showLoading(false);
    } catch (error) {
        showLoading(false);
        console.error('Error loading profile:', error);
        showMessage('Failed to load profile data', 'error');
    }
}

function updateProfileUI() {
    if (!userProfileData) return;
    
    // Update profile sidebar
    document.getElementById('profile-full-name').textContent = userProfileData.full_name || userProfileData.username;
    document.getElementById('profile-email').textContent = userProfileData.email;
    document.getElementById('username-text').textContent = userProfileData.full_name || userProfileData.username;
    
    // Update profile form
    document.getElementById('full_name').value = userProfileData.full_name || '';
    document.getElementById('username').value = userProfileData.username || '';
    document.getElementById('email').value = userProfileData.email || '';
    document.getElementById('phone').value = userProfileData.phone || '';
    document.getElementById('address').value = userProfileData.address || '';
    
    // Update member since (if we had this data)
    if (userProfileData.created_at) {
        const joinDate = new Date(userProfileData.created_at);
        document.getElementById('member-since').textContent = `Member since ${joinDate.getFullYear()}`;
    }
}

// Load user orders
async function loadUserOrders() {
    try {
        const response = await apiCall(`orders.php?action=user_orders&user_id=${currentUser.id}`);
        
        if (response.success && response.data) {
            userOrders = response.data;
            updateOrdersUI();
        }
    } catch (error) {
        console.error('Error loading orders:', error);
        // Continue without orders data
    }
}

function updateOrdersUI() {
    // Update stats
    const totalOrders = userOrders.length;
    const pendingOrders = userOrders.filter(order => order.status === 'pending' || order.status === 'processing').length;
    const deliveredOrders = userOrders.filter(order => order.status === 'delivered' || order.status === 'completed').length;
    const totalSpent = userOrders.reduce((sum, order) => sum + (parseFloat(order.total_amount) || 0), 0);
    
    document.getElementById('total-orders-count').textContent = totalOrders;
    document.getElementById('pending-orders-count').textContent = pendingOrders;
    document.getElementById('delivered-orders-count').textContent = deliveredOrders;
    document.getElementById('total-spent').textContent = `$${totalSpent.toFixed(2)}`;
    
    // Update recent orders list
    const ordersList = document.getElementById('recent-orders-list');
    if (userOrders.length === 0) {
        return; // Keep the empty state
    }
    
    // Show recent orders (last 3)
    const recentOrders = userOrders.slice(0, 3);
    ordersList.innerHTML = recentOrders.map(order => createOrderItemHTML(order)).join('');
}

function createOrderItemHTML(order) {
    const orderDate = new Date(order.order_date || order.created_at).toLocaleDateString();
    const status = order.status?.toLowerCase() || 'pending';
    const statusClass = `status-${status}`;
    const statusText = status.charAt(0).toUpperCase() + status.slice(1);
    
    return `
        <div class="order-item">
            <div class="order-info">
                <h3>Order #${order.id || order.order_id}</h3>
                <div class="order-date">${orderDate}</div>
                <div class="order-status ${statusClass}">${statusText}</div>
            </div>
            <div class="order-details">
                <div class="order-amount">$${(parseFloat(order.total_amount) || 0).toFixed(2)}</div>
                <div class="order-actions">
                    <button class="btn-view-order" onclick="viewOrder(${order.id || order.order_id})">
                        <i class="fas fa-eye"></i> View
                    </button>
                    <button class="btn-reorder" onclick="reorder(${order.id || order.order_id})">
                        <i class="fas fa-redo"></i> Reorder
                    </button>
                </div>
            </div>
        </div>
    `;
}

// Load user addresses
async function loadUserAddresses() {
    try {
        // Since we don't have a separate addresses endpoint, we'll use the user's address field
        // In a real app, you would have a separate addresses table
        const addresses = [];
        
        // Add the user's main address if available
        if (currentUser.address) {
            addresses.push({
                id: 1,
                label: 'Home',
                address: currentUser.address,
                city: currentUser.city || 'Colombo',
                postal_code: currentUser.postal_code || '',
                contact_person: currentUser.full_name,
                contact_phone: currentUser.phone,
                is_default: true
            });
        }
        
        userAddresses = addresses;
        updateAddressesUI();
    } catch (error) {
        console.error('Error loading addresses:', error);
    }
}

function updateAddressesUI() {
    const addressesList = document.getElementById('addresses-list');
    
    // Clear existing addresses except the add button
    const addButton = addressesList.querySelector('.add-address-card');
    addressesList.innerHTML = '';
    
    // Add addresses
    userAddresses.forEach(address => {
        addressesList.appendChild(createAddressCard(address));
    });
    
    // Add the add button back
    addressesList.appendChild(addButton);
}

function createAddressCard(address) {
    const card = document.createElement('div');
    card.className = `address-card ${address.is_default ? 'default' : ''}`;
    card.innerHTML = `
        ${address.is_default ? '<div class="address-badge">Default</div>' : ''}
        <div class="address-info">
            <h3><i class="fas fa-map-marker-alt"></i> ${address.label}</h3>
            <p>${address.address}</p>
            <p>${address.city} ${address.postal_code ? `- ${address.postal_code}` : ''}</p>
            <p><strong>Contact:</strong> ${address.contact_person}</p>
            <p><strong>Phone:</strong> ${address.contact_phone}</p>
        </div>
        <div class="address-actions">
            <button class="btn-edit-address" onclick="editAddress(${address.id})">
                <i class="fas fa-edit"></i> Edit
            </button>
            ${!address.is_default ? `
                <button class="btn-delete-address" onclick="deleteAddress(${address.id})">
                    <i class="fas fa-trash"></i> Delete
                </button>
                <button class="btn-set-default" onclick="setDefaultAddress(${address.id})">
                    <i class="fas fa-star"></i> Set Default
                </button>
            ` : ''}
        </div>
    `;
    
    return card;
}

// Load user wishlist
async function loadUserWishlist() {
    try {
        // In a real app, you would have a wishlist endpoint
        // For now, we'll simulate with localStorage
        const wishlistData = localStorage.getItem(`wishlist_${currentUser.id}`);
        userWishlist = wishlistData ? JSON.parse(wishlistData) : [];
        updateWishlistUI();
    } catch (error) {
        console.error('Error loading wishlist:', error);
    }
}

function updateWishlistUI() {
    const wishlistItems = document.getElementById('wishlist-items');
    const wishlistCount = document.getElementById('wishlist-count');
    
    wishlistCount.textContent = userWishlist.length;
    
    if (userWishlist.length === 0) {
        wishlistItems.innerHTML = `
            <div class="empty-state" style="grid-column: 1 / -1;">
                <i class="fas fa-heart"></i>
                <h3>Your Wishlist is Empty</h3>
                <p>Start adding your favorite cakes to your wishlist!</p>
                <a href="products.html" class="btn-primary">
                    <i class="fas fa-birthday-cake"></i> Browse Cakes
                </a>
            </div>
        `;
        return;
    }
    
    wishlistItems.innerHTML = userWishlist.map(item => createWishlistItemHTML(item)).join('');
}

function createWishlistItemHTML(item) {
    return `
        <div class="wishlist-item">
            <div class="wishlist-image">
                ${item.image_url ? 
                    `<img src="${item.image_url}" alt="${item.name}" onerror="this.src='images/cake-placeholder.jpg'">` :
                    `<i class="fas fa-birthday-cake"></i>`
                }
            </div>
            <div class="wishlist-info">
                <h3>${item.name}</h3>
                <div class="wishlist-price">$${(parseFloat(item.price) || 0).toFixed(2)}</div>
                <div class="wishlist-actions">
                    <button class="btn-add-to-cart" onclick="addToCartFromWishlist(${item.id})">
                        <i class="fas fa-cart-plus"></i> Add to Cart
                    </button>
                    <button class="btn-remove-wishlist" onclick="removeFromWishlist(${item.id})">
                        <i class="fas fa-trash"></i> Remove
                    </button>
                </div>
            </div>
        </div>
    `;
}

// Setup event listeners
function setupProfileEvents() {
    // Profile form submission
    document.getElementById('profile-form').addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const formData = {
            full_name: document.getElementById('full_name').value,
            username: document.getElementById('username').value,
            email: document.getElementById('email').value,
            phone: document.getElementById('phone').value,
            address: document.getElementById('address').value
        };
        
        try {
            showLoading(true);
            
            // In a real app, you would have an update profile endpoint
            // For now, we'll simulate the update
            await new Promise(resolve => setTimeout(resolve, 1000));
            
            // Update currentUser in localStorage
            currentUser = { ...currentUser, ...formData };
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            
            // Update UI
            updateProfileUI();
            
            showLoading(false);
            showMessage('Profile updated successfully!', 'success');
        } catch (error) {
            showLoading(false);
            console.error('Error updating profile:', error);
            showMessage('Failed to update profile', 'error');
        }
    });
    
    // Change password form
    document.getElementById('change-password-form')?.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const currentPassword = document.getElementById('current-password').value;
        const newPassword = document.getElementById('new-password').value;
        const confirmPassword = document.getElementById('confirm-password').value;
        
        if (newPassword !== confirmPassword) {
            showMessage('New passwords do not match', 'error');
            return;
        }
        
        if (newPassword.length < 6) {
            showMessage('Password must be at least 6 characters', 'error');
            return;
        }
        
        try {
            showLoading(true);
            
            // In a real app, you would call an API to change password
            // For now, we'll simulate
            await new Promise(resolve => setTimeout(resolve, 1000));
            
            showLoading(false);
            closeModal('change-password-modal');
            showMessage('Password changed successfully!', 'success');
            
            // Clear form
            this.reset();
        } catch (error) {
            showLoading(false);
            console.error('Error changing password:', error);
            showMessage('Failed to change password', 'error');
        }
    });
    
    // Add address form
    document.getElementById('add-address-form')?.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const addressData = {
            id: userAddresses.length + 1,
            label: document.getElementById('address-label').value,
            type: document.getElementById('address-type').value,
            address: document.getElementById('full-address').value,
            city: document.getElementById('city').value,
            postal_code: document.getElementById('postal-code').value,
            contact_person: document.getElementById('contact-person').value,
            contact_phone: document.getElementById('contact-phone').value,
            is_default: document.getElementById('set-default-address').checked
        };
        
        try {
            showLoading(true);
            
            // In a real app, you would save to database
            // For now, we'll save to localStorage
            if (addressData.is_default) {
                userAddresses.forEach(addr => addr.is_default = false);
            }
            
            userAddresses.push(addressData);
            
            // Save to localStorage
            localStorage.setItem(`addresses_${currentUser.id}`, JSON.stringify(userAddresses));
            
            // Update UI
            updateAddressesUI();
            
            showLoading(false);
            closeModal('add-address-modal');
            showMessage('Address added successfully!', 'success');
            
            // Clear form
            this.reset();
        } catch (error) {
            showLoading(false);
            console.error('Error adding address:', error);
            showMessage('Failed to add address', 'error');
        }
    });
    
    // Delete account confirmation
    document.getElementById('delete-confirm')?.addEventListener('input', function(e) {
        const deleteBtn = document.getElementById('delete-account-btn');
        deleteBtn.disabled = e.target.value.toUpperCase() !== 'DELETE';
    });
}

// Setup navigation
function setupNavigation() {
    // Sidebar menu clicks
    document.querySelectorAll('.sidebar-menu a[data-section]').forEach(item => {
        item.addEventListener('click', function(e) {
            e.preventDefault();
            
            // Remove active class from all items
            document.querySelectorAll('.sidebar-menu a').forEach(i => i.classList.remove('active'));
            document.querySelectorAll('.profile-section').forEach(s => s.classList.remove('active'));
            
            // Add active class to clicked item
            this.classList.add('active');
            
            // Show corresponding section
            const sectionId = this.dataset.section + '-section';
            document.getElementById(sectionId).classList.add('active');
            
            // Update URL hash
            window.location.hash = this.getAttribute('href');
        });
    });
    
    // Check URL hash on page load
    if (window.location.hash) {
        const hash = window.location.hash.substring(1);
        const menuItem = document.querySelector(`.sidebar-menu a[href="#${hash}"]`);
        if (menuItem) {
            menuItem.click();
        }
    }
}

// Modal functions
function showChangePasswordForm() {
    document.getElementById('change-password-modal').style.display = 'block';
}

function showAddAddressForm() {
    document.getElementById('add-address-modal').style.display = 'block';
}

function showDeleteAccountConfirm() {
    document.getElementById('delete-account-modal').style.display = 'block';
}

function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}

// Close modals when clicking outside
document.addEventListener('click', function(e) {
    if (e.target.classList.contains('modal')) {
        e.target.style.display = 'none';
    }
});

// Close modals with close button
document.querySelectorAll('.close').forEach(closeBtn => {
    closeBtn.addEventListener('click', function() {
        this.closest('.modal').style.display = 'none';
    });
});

// Wishlist functions
function addToCartFromWishlist(productId) {
    const item = userWishlist.find(item => item.id == productId);
    if (item) {
        addToCartFromProfile(productId);
        showMessage('Added to cart!', 'success');
    }
}

async function addToCartFromProfile(productId) {
    try {
        await apiCall('cart.php?action=add', {
            method: 'POST',
            body: JSON.stringify({
                user_id: currentUser.id,
                product_id: productId,
                quantity: 1
            })
        });
        
        // Update cart count
        updateCartCount();
    } catch (error) {
        console.error('Error adding to cart:', error);
        showMessage('Failed to add to cart', 'error');
    }
}

function removeFromWishlist(productId) {
    userWishlist = userWishlist.filter(item => item.id != productId);
    
    // Save to localStorage
    localStorage.setItem(`wishlist_${currentUser.id}`, JSON.stringify(userWishlist));
    
    // Update UI
    updateWishlistUI();
    showMessage('Removed from wishlist', 'success');
}

// Address functions
function editAddress(addressId) {
    const address = userAddresses.find(addr => addr.id == addressId);
    if (address) {
        // Fill the add address form with existing data
        document.getElementById('address-label').value = address.label;
        document.getElementById('address-type').value = address.type;
        document.getElementById('full-address').value = address.address;
        document.getElementById('city').value = address.city;
        document.getElementById('postal-code').value = address.postal_code;
        document.getElementById('contact-person').value = address.contact_person;
        document.getElementById('contact-phone').value = address.contact_phone;
        document.getElementById('set-default-address').checked = address.is_default;
        
        // Change form to edit mode
        const form = document.getElementById('add-address-form');
        form.dataset.editId = addressId;
        form.querySelector('button[type="submit"]').textContent = 'Update Address';
        
        // Show modal
        showAddAddressForm();
    }
}

function deleteAddress(addressId) {
    if (confirm('Are you sure you want to delete this address?')) {
        userAddresses = userAddresses.filter(addr => addr.id != addressId);
        
        // If we deleted the default, set another as default
        if (userAddresses.length > 0 && !userAddresses.some(addr => addr.is_default)) {
            userAddresses[0].is_default = true;
        }
        
        // Save to localStorage
        localStorage.setItem(`addresses_${currentUser.id}`, JSON.stringify(userAddresses));
        
        // Update UI
        updateAddressesUI();
        showMessage('Address deleted successfully', 'success');
    }
}

function setDefaultAddress(addressId) {
    userAddresses.forEach(addr => {
        addr.is_default = addr.id == addressId;
    });
    
    // Save to localStorage
    localStorage.setItem(`addresses_${currentUser.id}`, JSON.stringify(userAddresses));
    
    // Update UI
    updateAddressesUI();
    showMessage('Default address updated', 'success');
}

// Order functions
function viewOrder(orderId) {
    // Redirect to orders page with order details
    window.location.href = `orders.html#order-${orderId}`;
}

async function reorder(orderId) {
    try {
        // Get order details
        const response = await apiCall(`orders.php?action=details&order_id=${orderId}&user_id=${currentUser.id}`);
        
        if (response.success && response.data && response.data.items) {
            // Add all items to cart
            for (const item of response.data.items) {
                await apiCall('cart.php?action=add', {
                    method: 'POST',
                    body: JSON.stringify({
                        user_id: currentUser.id,
                        product_id: item.product_id,
                        quantity: item.quantity || 1
                    })
                });
            }
            
            showMessage('All items added to cart!', 'success');
            
            // Redirect to cart
            setTimeout(() => {
                window.location.href = 'cart.html';
            }, 1500);
        }
    } catch (error) {
        console.error('Error reordering:', error);
        showMessage('Failed to reorder', 'error');
    }
}

// Account functions
function enable2FA() {
    showMessage('Two-factor authentication setup coming soon!', 'info');
}

function viewLoginActivity() {
    showMessage('Login activity feature coming soon!', 'info');
}

function deleteAccount() {
    const confirmInput = document.getElementById('delete-confirm');
    if (confirmInput.value.toUpperCase() !== 'DELETE') {
        showMessage('Please type "DELETE" to confirm', 'error');
        return;
    }
    
    if (confirm('Are you absolutely sure? This action cannot be undone.')) {
        showLoading(true);
        
        // In a real app, you would call an API to delete the account
        // For now, we'll simulate
        setTimeout(() => {
            showLoading(false);
            closeModal('delete-account-modal');
            
            // Logout and redirect
            logout();
            showMessage('Account deleted successfully', 'success');
        }, 2000);
    }
}

function exportData() {
    showMessage('Data export feature coming soon!', 'info');
}

function resetForm() {
    document.getElementById('profile-form').reset();
    updateProfileUI();
}

function changeAvatar() {
    // In a real app, this would open a file picker
    showMessage('Avatar upload feature coming soon!', 'info');
}

// Helper function to show loading
function showLoading(show) {
    const loading = document.getElementById('loading');
    if (loading) {
        loading.style.display = show ? 'flex' : 'none';
    }
}

// Initialize when page loads
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeProfilePage);
} else {
    initializeProfilePage();
}