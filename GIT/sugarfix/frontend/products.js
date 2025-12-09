
let allProducts = [];
let filteredProducts = [];
let currentView = 'grid';
let currentPage = 1;
let productsPerPage = 12;
let categories = [];
let currentFilters = {
    category: '',
    price: '',
    search: '',
    sort: 'name'
};

// Initialize products page
document.addEventListener('DOMContentLoaded', function() {
    if (window.location.pathname.includes('products.html')) {
        initializeProductsPage();
    }
});

function initializeProductsPage() {
    loadAllProducts();
    loadCategoriesForFilter();
    setupProductsPageEvents();
    
    // Check URL for category filter
    const urlParams = new URLSearchParams(window.location.search);
    const categoryId = urlParams.get('category');
    if (categoryId) {
        document.getElementById('category-filter').value = categoryId;
        currentFilters.category = categoryId;
        const checkboxes = document.querySelectorAll(`input[name="category"]`);
        checkboxes.forEach(cb => {
            if (cb.value === categoryId) cb.checked = true;
        });
    }
}

// API Call Helper (reuse from script.js)
async function apiCall(endpoint, options = {}) {
    try {
        const response = await fetch(`${API_BASE}/${endpoint}`, {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });
        
        const data = await response.json();
        
        if (!data.success) {
            throw new Error(data.message);
        }
        
        return data;
    } catch (error) {
        console.error(`API Error (${endpoint}):`, error);
        throw error;
    }
}

// Load all products
async function loadAllProducts() {
    try {
        showProductsLoading(true);
        const data = await apiCall('products.php?action=get_all');
        allProducts = data.data || [];
        filteredProducts = [...allProducts];
        
        showProductsLoading(false);
        renderProducts();
        updateProductsCount();
    } catch (error) {
        showProductsLoading(false);
        document.getElementById('all-products-grid').innerHTML = `
            <div class="error-message" style="grid-column: 1/-1; text-align: center; padding: 40px;">
                <i class="fas fa-exclamation-triangle" style="font-size: 3rem; color: #f44336; margin-bottom: 20px;"></i>
                <p style="color: #f44336; font-size: 1.1rem;">Failed to load products. Please try again later.</p>
                <button onclick="loadAllProducts()" class="btn-primary" style="margin-top: 20px;">
                    <i class="fas fa-redo"></i> Retry
                </button>
            </div>
        `;
        console.error('Error loading products:', error);
    }
}

// Load categories for filter dropdown and sidebar
async function loadCategoriesForFilter() {
    try {
        const data = await apiCall('categories.php');
        categories = data.data || [];
        populateCategoryFilters();
    } catch (error) {
        console.error('Error loading categories:', error);
    }
}

function populateCategoryFilters() {
    const categoryFilter = document.getElementById('category-filter');
    const sidebarCategories = document.getElementById('sidebar-categories');
    
    if (categoryFilter && categories.length > 0) {
        categoryFilter.innerHTML = '<option value="">All Categories</option>' +
            categories.map(cat => `<option value="${cat.id}">${cat.name}</option>`).join('');
    }
    
    if (sidebarCategories && categories.length > 0) {
        sidebarCategories.innerHTML = categories.map(category => `
            <label class="checkbox-label">
                <input type="checkbox" name="category" value="${category.id}" 
                       onchange="handleCategoryCheckbox()">
                <span>${category.name}</span>
            </label>
        `).join('');
    }
}

// Show/hide products loading indicator
function showProductsLoading(show) {
    const loadingIndicator = document.getElementById('loading-products');
    const productsGrid = document.getElementById('all-products-grid');
    
    if (loadingIndicator) {
        loadingIndicator.style.display = show ? 'flex' : 'none';
    }
    
    if (productsGrid && show) {
        productsGrid.innerHTML = '';
    }
}

// Render products based on current view
function renderProducts() {
    const container = document.getElementById('all-products-grid');
    const noProductsDiv = document.getElementById('no-products');
    const pagination = document.getElementById('pagination');
    
    if (!container) return;
    
    // Calculate pagination
    const totalPages = Math.ceil(filteredProducts.length / productsPerPage);
    const startIndex = (currentPage - 1) * productsPerPage;
    const endIndex = startIndex + productsPerPage;
    const pageProducts = filteredProducts.slice(startIndex, endIndex);
    
    // Show/hide no products message
    if (filteredProducts.length === 0) {
        container.style.display = 'none';
        if (noProductsDiv) {
            noProductsDiv.style.display = 'flex';
            noProductsDiv.innerHTML = `
                <i class="fas fa-cake" style="font-size: 3rem; color: #ddd; margin-bottom: 20px;"></i>
                <h3 style="color: #333; margin-bottom: 10px;">No cakes found</h3>
                <p style="color: #666; margin-bottom: 20px;">Try adjusting your filters or search term</p>
                <button onclick="clearFilters()" class="btn-primary">
                    <i class="fas fa-times"></i> Clear All Filters
                </button>
            `;
        }
        if (pagination) pagination.style.display = 'none';
        return;
    } else {
        container.style.display = currentView === 'grid' ? 'grid' : 'block';
        if (noProductsDiv) noProductsDiv.style.display = 'none';
        if (pagination) pagination.style.display = 'flex';
    }
    
    // Render products
    if (currentView === 'grid') {
        container.innerHTML = pageProducts.map(product => createProductCard(product)).join('');
        container.className = 'products-grid grid-view';
    } else {
        container.innerHTML = pageProducts.map(product => createProductListItem(product)).join('');
        container.className = 'products-grid list-view';
    }
    
    // Update pagination
    updatePagination(totalPages);
}

// Create product card (grid view)
function createProductCard(product) {
    // Check if product is in cart
    let isInCart = false;
    if (currentUser && window.cartItems) {
        isInCart = window.cartItems.some(item => item.product_id == product.id);
    }
    
    // Get category name
    const categoryName = categories.find(cat => cat.id == product.category_id)?.name || 'Cake';
    
    // Check if product is on sale
    const hasDiscount = product.discount_price && product.discount_price < product.price;
    
    return `
        <div class="product-card">
            ${product.is_new ? '<span class="product-badge new">New</span>' : ''}
            ${hasDiscount ? '<span class="product-badge sale">Sale</span>' : ''}
            
            <div class="product-image">
                ${product.image_url ? 
                    `<img src="${product.image_url}" alt="${product.name}" 
                          onerror="this.src='images/cake-placeholder.jpg'">` :
                    `<i class="fas fa-birthday-cake"></i>`
                }
                <div class="product-overlay">
                    <button onclick="showQuickView(${product.id})" class="btn-view">
                        <i class="fas fa-eye"></i> Quick View
                    </button>
                </div>
            </div>
            
            <div class="product-info">
                <span class="product-category">${categoryName}</span>
                <h3 class="product-title">${product.name}</h3>
                <p class="product-description">${product.description?.substring(0, 80) || ''}${product.description?.length > 80 ? '...' : ''}</p>
                
                <div class="product-price-section">
                    ${hasDiscount ? 
                        `<div class="price-discount">
                            <span class="original-price">$${product.price}</span>
                            <span class="discount-price">$${product.discount_price}</span>
                        </div>` :
                        `<div class="price">$${product.price}</div>`
                    }
                    <div class="product-weight">${product.weight || '1kg'}</div>
                </div>
                
                <div class="product-actions">
                    <button class="btn-add-cart ${isInCart ? 'in-cart' : ''}" 
                            onclick="addToCartFromProducts(${product.id})"
                            ${!currentUser ? 'disabled' : ''}>
                        <i class="fas ${isInCart ? 'fa-check' : 'fa-shopping-cart'}"></i>
                        ${!currentUser ? 'Login to Add' : (isInCart ? 'In Cart' : 'Add to Cart')}
                    </button>
                    <button class="btn-wishlist" onclick="toggleWishlist(${product.id})">
                        <i class="far fa-heart"></i>
                    </button>
                </div>
                
                <div class="product-rating">
                    ${generateStarRating(product.rating || 4.0)}
                    <span class="rating-count">(${product.review_count || 0})</span>
                </div>
            </div>
        </div>
    `;
}

// Create product list item (list view)
function createProductListItem(product) {
    // Check if product is in cart
    let isInCart = false;
    if (currentUser && window.cartItems) {
        isInCart = window.cartItems.some(item => item.product_id == product.id);
    }
    
    // Get category name
    const categoryName = categories.find(cat => cat.id == product.category_id)?.name || 'Cake';
    
    // Check if product is on sale
    const hasDiscount = product.discount_price && product.discount_price < product.price;
    
    return `
        <div class="product-list-item">
            <div class="list-image">
                ${product.image_url ? 
                    `<img src="${product.image_url}" alt="${product.name}" 
                          onerror="this.src='images/cake-placeholder.jpg'">` :
                    `<i class="fas fa-birthday-cake"></i>`
                }
            </div>
            
            <div class="list-details">
                <h3 class="list-title">${product.name}</h3>
                <span class="list-category">${categoryName}</span>
                <p class="list-description">${product.description || ''}</p>
                
                <div class="list-features">
                    <span><i class="fas fa-weight"></i> ${product.weight || '1kg'}</span>
                    <span><i class="fas fa-users"></i> Serves ${product.serves || '8-10'}</span>
                    ${product.ingredients ? 
                        `<span><i class="fas fa-leaf"></i> ${product.ingredients.split(',')[0] || ''}</span>` : 
                        ''
                    }
                </div>
            </div>
            
            <div class="list-price-section">
                ${hasDiscount ? 
                    `<div class="list-price-discount">
                        <span class="list-original-price">$${product.price}</span>
                        <span class="list-discount-price">$${product.discount_price}</span>
                    </div>` :
                    `<div class="list-price">$${product.price}</div>`
                }
                
                <div class="list-rating">
                    ${generateStarRating(product.rating || 4.0)}
                </div>
                
                <div class="list-actions">
                    <button class="btn-add-cart ${isInCart ? 'in-cart' : ''}" 
                            onclick="addToCartFromProducts(${product.id})"
                            ${!currentUser ? 'disabled' : ''}>
                        <i class="fas ${isInCart ? 'fa-check' : 'fa-shopping-cart'}"></i>
                        ${!currentUser ? 'Login to Add' : (isInCart ? 'In Cart' : 'Add to Cart')}
                    </button>
                    <button class="btn-quick-view" onclick="showQuickView(${product.id})">
                        <i class="fas fa-eye"></i> Quick View
                    </button>
                </div>
            </div>
        </div>
    `;
}

// Generate star rating HTML
function generateStarRating(rating) {
    const fullStars = Math.floor(rating);
    const halfStar = rating % 1 >= 0.5;
    const emptyStars = 5 - fullStars - (halfStar ? 1 : 0);
    
    let stars = '';
    for (let i = 0; i < fullStars; i++) {
        stars += '<i class="fas fa-star"></i>';
    }
    if (halfStar) {
        stars += '<i class="fas fa-star-half-alt"></i>';
    }
    for (let i = 0; i < emptyStars; i++) {
        stars += '<i class="far fa-star"></i>';
    }
    
    return stars;
}

// Search products function
function searchProducts() {
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
        currentFilters.search = searchInput.value.toLowerCase();
        applyFilters();
    }
}

// Filter products function
function filterProducts() {
    const categoryFilter = document.getElementById('category-filter');
    const priceFilter = document.getElementById('price-filter');
    
    if (categoryFilter) {
        currentFilters.category = categoryFilter.value;
    }
    
    if (priceFilter) {
        currentFilters.price = priceFilter.value;
    }
    
    applyFilters();
}

// Handle category checkbox changes
function handleCategoryCheckbox() {
    const checkedCategories = Array.from(
        document.querySelectorAll('input[name="category"]:checked')
    ).map(cb => cb.value);
    
    // Update dropdown to match first checked category or clear if none
    const categoryFilter = document.getElementById('category-filter');
    if (checkedCategories.length === 0) {
        if (categoryFilter) categoryFilter.value = '';
        currentFilters.category = '';
    } else if (checkedCategories.length === 1) {
        if (categoryFilter) categoryFilter.value = checkedCategories[0];
        currentFilters.category = checkedCategories[0];
    }
    
    applyFilters();
}

// Apply all filters
function applyFilters() {
    let filtered = allProducts;
    
    // Apply search filter
    if (currentFilters.search) {
        filtered = filtered.filter(product => 
            product.name.toLowerCase().includes(currentFilters.search) ||
            (product.description && product.description.toLowerCase().includes(currentFilters.search)) ||
            (product.ingredients && product.ingredients.toLowerCase().includes(currentFilters.search))
        );
    }
    
    // Apply category filter from dropdown
    if (currentFilters.category) {
        filtered = filtered.filter(product => 
            product.category_id == currentFilters.category
        );
    }
    
    // Apply price filter
    if (currentFilters.price) {
        const [min, max] = currentFilters.price.split('-').map(Number);
        filtered = filtered.filter(product => {
            const price = product.discount_price || product.price;
            return price >= min && price <= max;
        });
    }
    
    // Apply checkbox filters
    const checkedCategories = Array.from(
        document.querySelectorAll('input[name="category"]:checked')
    ).map(cb => cb.value);
    
    if (checkedCategories.length > 0) {
        filtered = filtered.filter(product => 
            checkedCategories.includes(product.category_id.toString())
        );
    }
    
    // Apply sort
    if (currentFilters.sort) {
        sortProductsArray(filtered);
    }
    
    filteredProducts = filtered;
    currentPage = 1;
    renderProducts();
    updateProductsCount();
}

// Sort products
function sortProducts() {
    const sortBy = document.getElementById('sort-by');
    if (sortBy) {
        currentFilters.sort = sortBy.value;
        sortProductsArray(filteredProducts);
        renderProducts();
    }
}

function sortProductsArray(products) {
    products.sort((a, b) => {
        switch (currentFilters.sort) {
            case 'name':
                return a.name.localeCompare(b.name);
            case 'name_desc':
                return b.name.localeCompare(a.name);
            case 'price_low':
                return (a.discount_price || a.price) - (b.discount_price || b.price);
            case 'price_high':
                return (b.discount_price || b.price) - (a.discount_price || a.price);
            case 'popular':
                return (b.order_count || 0) - (a.order_count || 0);
            default:
                return 0;
        }
    });
}

// Toggle between grid and list view
function toggleView(view) {
    currentView = view;
    const gridBtn = document.getElementById('view-grid');
    const listBtn = document.getElementById('view-list');
    
    if (gridBtn && listBtn) {
        gridBtn.classList.toggle('active', view === 'grid');
        listBtn.classList.toggle('active', view === 'list');
    }
    
    renderProducts();
}

// Update price range display
function updatePriceRange() {
    const minPrice = document.getElementById('price-min')?.value || 0;
    const maxPrice = document.getElementById('price-max')?.value || 200;
    
    const minDisplay = document.getElementById('min-price-display');
    const maxDisplay = document.getElementById('max-price-display');
    
    if (minDisplay) minDisplay.textContent = minPrice;
    if (maxDisplay) maxDisplay.textContent = maxPrice;
}

// Apply price range filter
function applyPriceRange() {
    const minPrice = parseInt(document.getElementById('price-min')?.value || 0);
    const maxPrice = parseInt(document.getElementById('price-max')?.value || 200);
    
    filteredProducts = allProducts.filter(product => {
        const price = product.discount_price || product.price;
        return price >= minPrice && price <= maxPrice;
    });
    
    currentPage = 1;
    renderProducts();
    updateProductsCount();
}

// Clear all filters
function clearFilters() {
    // Reset search
    const searchInput = document.getElementById('search-input');
    if (searchInput) searchInput.value = '';
    
    // Reset dropdowns
    const categoryFilter = document.getElementById('category-filter');
    const priceFilter = document.getElementById('price-filter');
    const sortBy = document.getElementById('sort-by');
    
    if (categoryFilter) categoryFilter.value = '';
    if (priceFilter) priceFilter.value = '';
    if (sortBy) sortBy.value = 'name';
    
    // Reset checkboxes
    document.querySelectorAll('input[name="category"]').forEach(cb => cb.checked = false);
    
    // Reset price range sliders
    const priceMin = document.getElementById('price-min');
    const priceMax = document.getElementById('price-max');
    if (priceMin) priceMin.value = 0;
    if (priceMax) priceMax.value = 200;
    updatePriceRange();
    
    // Reset filters object
    currentFilters = {
        category: '',
        price: '',
        search: '',
        sort: 'name'
    };
    
    // Reset to grid view
    currentView = 'grid';
    const gridBtn = document.getElementById('view-grid');
    const listBtn = document.getElementById('view-list');
    if (gridBtn && listBtn) {
        gridBtn.classList.add('active');
        listBtn.classList.remove('active');
    }
    
    // Reset products
    filteredProducts = [...allProducts];
    currentPage = 1;
    renderProducts();
    updateProductsCount();
}

// Update products count display
function updateProductsCount() {
    const countElement = document.getElementById('products-count');
    if (countElement) {
        const start = (currentPage - 1) * productsPerPage + 1;
        const end = Math.min(currentPage * productsPerPage, filteredProducts.length);
        countElement.textContent = `Showing ${start}-${end} of ${filteredProducts.length} products`;
    }
}

// Pagination functions
function updatePagination(totalPages) {
    const prevBtn = document.getElementById('prev-page');
    const nextBtn = document.getElementById('next-page');
    const pageNumbers = document.getElementById('page-numbers');
    
    if (!prevBtn || !nextBtn || !pageNumbers) return;
    
    // Update button states
    prevBtn.disabled = currentPage === 1;
    nextBtn.disabled = currentPage === totalPages || totalPages === 0;
    
    // Generate page numbers
    let pagesHTML = '';
    for (let i = 1; i <= totalPages; i++) {
        if (i === 1 || i === totalPages || (i >= currentPage - 1 && i <= currentPage + 1)) {
            pagesHTML += `
                <button class="page-number ${i === currentPage ? 'active' : ''}" 
                        onclick="goToPage(${i})">
                    ${i}
                </button>
            `;
        } else if (i === currentPage - 2 || i === currentPage + 2) {
            pagesHTML += '<span class="page-dots">...</span>';
        }
    }
    
    pageNumbers.innerHTML = pagesHTML;
}

function changePage(delta) {
    const totalPages = Math.ceil(filteredProducts.length / productsPerPage);
    const newPage = currentPage + delta;
    
    if (newPage >= 1 && newPage <= totalPages) {
        currentPage = newPage;
        renderProducts();
    }
}

function goToPage(page) {
    const totalPages = Math.ceil(filteredProducts.length / productsPerPage);
    
    if (page >= 1 && page <= totalPages) {
        currentPage = page;
        renderProducts();
    }
}

// Show quick view modal
async function showQuickView(productId) {
    try {
        showLoading(true);
        const data = await apiCall(`products.php?action=view&id=${productId}`);
        showLoading(false);
        
        if (data.success && data.data) {
            const product = data.data[0] || data.data;
            const isInCart = currentUser && window.cartItems && 
                            window.cartItems.some(item => item.product_id == productId);
            
            // Get category name
            const categoryName = categories.find(cat => cat.id == product.category_id)?.name || 'Cake';
            
            const modalContent = `
                <div class="quick-view-container">
                    <div class="quick-view-image">
                        ${product.image_url ? 
                            `<img src="${product.image_url}" alt="${product.name}" 
                                  onerror="this.src='images/cake-placeholder.jpg'">` :
                            `<i class="fas fa-birthday-cake" style="font-size: 10rem; color: #eee;"></i>`
                        }
                    </div>
                    <div class="quick-view-details">
                        <h2>${product.name}</h2>
                        <div class="quick-view-category">${categoryName}</div>
                        
                        <div class="quick-view-price">
                            ${product.discount_price && product.discount_price < product.price ? 
                                `<div class="discount-price-section">
                                    <span class="original-price">$${product.price}</span>
                                    <span class="current-price">$${product.discount_price}</span>
                                    <span class="discount-percent">
                                        Save ${Math.round((1 - product.discount_price / product.price) * 100)}%
                                    </span>
                                </div>` :
                                `<div class="regular-price">$${product.price}</div>`
                            }
                        </div>
                        
                        <div class="quick-view-description">
                            <h4>Description</h4>
                            <p>${product.description || 'No description available.'}</p>
                        </div>
                        
                        ${product.ingredients ? `
                        <div class="quick-view-ingredients">
                            <h4>Ingredients</h4>
                            <p>${product.ingredients}</p>
                        </div>
                        ` : ''}
                        
                        <div class="quick-view-specs">
                            <div class="spec-item">
                                <i class="fas fa-weight"></i>
                                <span>Weight: ${product.weight || '1kg'}</span>
                            </div>
                            <div class="spec-item">
                                <i class="fas fa-users"></i>
                                <span>Serves: ${product.serves || '8-10'}</span>
                            </div>
                            <div class="spec-item">
                                <i class="fas fa-clock"></i>
                                <span>Preparation: ${product.preparation_time || '24-48 hours'}</span>
                            </div>
                        </div>
                        
                        <div class="quick-view-actions">
                            <div class="quantity-selector">
                                <button onclick="updateQuantity(-1)">-</button>
                                <input type="number" id="quick-quantity" value="1" min="1" max="10">
                                <button onclick="updateQuantity(1)">+</button>
                            </div>
                            <button class="btn-add-cart-large ${isInCart ? 'in-cart' : ''}" 
                                    onclick="addToCartFromProducts(${productId}, parseInt(document.getElementById('quick-quantity').value))"
                                    ${!currentUser ? 'disabled' : ''}>
                                <i class="fas ${isInCart ? 'fa-check' : 'fa-shopping-cart'}"></i>
                                ${!currentUser ? 'Login to Add' : (isInCart ? 'Already in Cart' : 'Add to Cart')}
                            </button>
                            <button class="btn-wishlist-large" onclick="toggleWishlist(${productId})">
                                <i class="far fa-heart"></i> Add to Wishlist
                            </button>
                        </div>
                    </div>
                </div>
            `;
            
            const quickViewModal = document.getElementById('quick-view-modal');
            const quickViewProduct = document.getElementById('quick-view-product');
            
            if (quickViewModal && quickViewProduct) {
                quickViewProduct.innerHTML = modalContent;
                quickViewModal.style.display = 'block';
            }
        }
    } catch (error) {
        showLoading(false);
        console.error('Error loading product details:', error);
        showMessage('Failed to load product details', 'error');
    }
}

// Update quantity in quick view
function updateQuantity(change) {
    const quantityInput = document.getElementById('quick-quantity');
    if (quantityInput) {
        let newValue = parseInt(quantityInput.value) + change;
        if (newValue < 1) newValue = 1;
        if (newValue > 10) newValue = 10;
        quantityInput.value = newValue;
    }
}

// Add to cart from products page
function addToCartFromProducts(productId, quantity = 1) {
    if (!currentUser) {
        showMessage('Please login to add items to cart', 'error');
        showLogin();
        return;
    }
    
    // Use the addToCart function from script.js if it exists
    if (typeof window.addToCart === 'function') {
        window.addToCart(productId, quantity);
        
        // Update the UI immediately
        setTimeout(() => {
            renderProducts();
            const quickViewModal = document.getElementById('quick-view-modal');
            if (quickViewModal && quickViewModal.style.display === 'block') {
                showQuickView(productId); // Refresh quick view
            }
        }, 500);
    } else {
        // Fallback if addToCart doesn't exist
        showMessage('Added to cart!', 'success');
    }
}

// Toggle wishlist (placeholder function)
function toggleWishlist(productId) {
    if (!currentUser) {
        showMessage('Please login to add to wishlist', 'error');
        showLogin();
        return;
    }
    
    // Toggle heart icon
    const heartIcons = document.querySelectorAll(`[onclick="toggleWishlist(${productId})"] i`);
    heartIcons.forEach(icon => {
        if (icon.classList.contains('far')) {
            icon.classList.replace('far', 'fas');
            icon.style.color = '#e91e63';
            showMessage('Added to wishlist!', 'success');
        } else {
            icon.classList.replace('fas', 'far');
            icon.style.color = '';
            showMessage('Removed from wishlist', 'info');
        }
    });
}

// Setup event listeners for products page
function setupProductsPageEvents() {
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
    
    // Add keyboard support for search
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
        searchInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                searchProducts();
            }
        });
    }
}

// Helper function to show loading
function showLoading(show) {
    const loading = document.getElementById('loading');
    if (loading) {
        loading.style.display = show ? 'flex' : 'none';
    }
}

// Helper function to show messages
function showMessage(message, type = 'info') {
    // Check if showMessage exists in script.js
    if (typeof window.showMessage === 'function') {
        window.showMessage(message, type);
        return;
    }
    
    // Fallback implementation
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

// Add CSS for animations if not present
if (!document.querySelector('style[data-products-css]')) {
    const style = document.createElement('style');
    style.setAttribute('data-products-css', 'true');
    style.textContent = `
        @keyframes slideIn {
            from { transform: translateX(100%); opacity: 0; }
            to { transform: translateX(0); opacity: 1; }
        }
        @keyframes slideOut {
            from { transform: translateX(0); opacity: 1; }
            to { transform: translateX(100%); opacity: 0; }
        }
        .grid-view {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
            gap: 25px;
        }
        .list-view {
            display: flex;
            flex-direction: column;
            gap: 20px;
        }
        .product-card {
            background: white;
            border-radius: 10px;
            overflow: hidden;
            box-shadow: 0 3px 15px rgba(0,0,0,0.08);
            transition: transform 0.3s;
        }
        .product-card:hover {
            transform: translateY(-5px);
        }
        .product-badge {
            position: absolute;
            top: 10px;
            right: 10px;
            padding: 5px 10px;
            border-radius: 4px;
            color: white;
            font-size: 0.8rem;
            font-weight: 600;
            z-index: 1;
        }
        .product-badge.new { background: #4CAF50; }
        .product-badge.sale { background: #ff5722; }
        .product-image {
            height: 200px;
            overflow: hidden;
            position: relative;
            display: flex;
            align-items: center;
            justify-content: center;
            background: #f8f9fa;
        }
        .product-image i {
            font-size: 5rem;
            color: #ddd;
        }
        .product-image img {
            width: 100%;
            height: 100%;
            object-fit: cover;
        }
        .product-overlay {
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0,0,0,0.5);
            display: flex;
            align-items: center;
            justify-content: center;
            opacity: 0;
            transition: opacity 0.3s;
        }
        .product-card:hover .product-overlay {
            opacity: 1;
        }
        .btn-view {
            padding: 10px 20px;
            background: white;
            color: #333;
            border: none;
            border-radius: 6px;
            cursor: pointer;
        }
        .product-info {
            padding: 20px;
        }
        .product-category {
            color: #e91e63;
            font-size: 0.85rem;
            font-weight: 500;
        }
        .product-title {
            margin: 10px 0;
            font-size: 1.2rem;
        }
        .product-description {
            color: #666;
            font-size: 0.95rem;
            margin-bottom: 15px;
        }
        .product-price-section {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 15px;
        }
        .price-discount {
            display: flex;
            align-items: center;
            gap: 10px;
        }
        .original-price {
            color: #999;
            text-decoration: line-through;
        }
        .discount-price {
            color: #e91e63;
            font-size: 1.3rem;
            font-weight: 600;
        }
        .price {
            color: #333;
            font-size: 1.3rem;
            font-weight: 600;
        }
        .product-weight {
            color: #666;
        }
        .product-actions {
            display: flex;
            gap: 10px;
            margin-bottom: 15px;
        }
        .btn-add-cart {
            flex: 1;
            padding: 10px;
            background: #e91e63;
            color: white;
            border: none;
            border-radius: 6px;
            cursor: pointer;
        }
        .btn-add-cart.in-cart {
            background: #4CAF50;
        }
        .btn-add-cart:disabled {
            background: #ccc;
            cursor: not-allowed;
        }
        .btn-wishlist {
            width: 40px;
            height: 40px;
            border: 1px solid #ddd;
            background: white;
            border-radius: 6px;
            cursor: pointer;
        }
        .product-rating {
            color: #ff9800;
        }
    `;
    document.head.appendChild(style);
}