(function (run) { if (document.readyState !== 'loading') run(); else document.addEventListener('DOMContentLoaded', run); })(() => {
    // Create mobile menu overlay
    const mobileMenuOverlay = document.createElement('div');
    mobileMenuOverlay.className = 'mobile-menu-overlay';
    mobileMenuOverlay.innerHTML = `
        <div class="mobile-menu">
            <div class="menu-header">
                <h2>Menu</h2>
                <button class="close-menu">&times;</button>
            </div>
            <nav class="menu-items">
                <a href="#hero" class="menu-item">Home</a>
                ${(window.TWG_CATEGORIES || []).map(c => `<a href="#cat-${c.id}" class="menu-item">${TWG_API.esc(c.title)}</a>`).join('')}
                <a href="#about" class="menu-item">About Us</a>
                <a href="#contact" class="menu-item">Contact</a>
            </nav>
        </div>
    `;
    document.body.appendChild(mobileMenuOverlay);

    // Menu toggle functionality
    const menuToggle = document.querySelector('.menu-toggle');
    const closeMenu = mobileMenuOverlay.querySelector('.close-menu');

    menuToggle.addEventListener('click', () => {
        mobileMenuOverlay.classList.add('active');
        document.body.style.overflow = 'hidden'; // Prevent scrolling when menu is open
    });

    closeMenu.addEventListener('click', () => {
        mobileMenuOverlay.classList.remove('active');
        document.body.style.overflow = ''; // Restore scrolling
    });

    // Close menu when clicking outside
    mobileMenuOverlay.addEventListener('click', (e) => {
        if (e.target === mobileMenuOverlay) {
            mobileMenuOverlay.classList.remove('active');
            document.body.style.overflow = '';
        }
    });

    // Search Toggle
    const searchButton = document.querySelector('.fa-search').parentElement;
    const searchOverlay = document.createElement('div');
    searchOverlay.className = 'search-overlay';
    searchOverlay.innerHTML = `
        <div class="search-container">
            <input type="text" placeholder="Search products...">
            <button class="close-search">&times;</button>
        </div>
    `;
    document.body.appendChild(searchOverlay);

    searchButton.classList.add('search-button');

    searchButton.addEventListener('click', () => {
        searchOverlay.classList.add('active');
        setTimeout(() => {
            searchOverlay.querySelector('input').focus();
        }, 100);
    });

    searchOverlay.querySelector('.close-search').addEventListener('click', () => {
        searchOverlay.classList.remove('active');
    });

    // Search functionality
    const searchInput = searchOverlay.querySelector('input');
    const productGrid = document.querySelector('.product-grid');
    const products = Array.from(document.querySelectorAll('.product-card'));

    searchInput.addEventListener('input', (e) => {
        const searchTerm = e.target.value.toLowerCase().trim();
        let searchResults = searchOverlay.querySelector('.search-results');
        
        if (!searchResults) {
            searchResults = document.createElement('div');
            searchResults.className = 'search-results';
            searchOverlay.querySelector('.search-container').appendChild(searchResults);
        }

        if (searchTerm === '') {
            searchResults.innerHTML = '';
            return;
        }

        const filteredProducts = Array.from(document.querySelectorAll('.product-card')).filter(product => {
            const name = product.querySelector('h3').textContent.toLowerCase();
            const price = product.querySelector('.price').textContent.toLowerCase();
            return name.includes(searchTerm) || price.includes(searchTerm);
        });

        if (filteredProducts.length === 0) {
            searchResults.innerHTML = `
                <div class="no-results">
                    <i class="fas fa-search"></i>
                    <p>No products found matching "${searchTerm}"</p>
                </div>
            `;
        } else {
            searchResults.innerHTML = filteredProducts.map(product => `
                <div class="search-result-item" data-id="${product.dataset.id}">
                    <img src="${product.querySelector('img').src}" alt="${product.querySelector('h3').textContent}">
                    <div class="search-result-details">
                        <h4>${product.querySelector('h3').textContent}</h4>
                        <p class="price">${product.querySelector('.price').textContent}</p>
                    </div>
                    <button class="add-to-cart-btn">
                        <i class="fas fa-shopping-cart"></i> Add
                    </button>
                </div>
            `).join('');
        }
    });

    // Add click handlers for search results
    searchOverlay.addEventListener('click', (e) => {
        const searchResultItem = e.target.closest('.search-result-item');
        if (!searchResultItem) return;

        const addToCartBtn = e.target.closest('.add-to-cart-btn');
        if (addToCartBtn) {
            e.stopPropagation();
            const productId = searchResultItem.dataset.id;
            const product = {
                id: productId,
                name: searchResultItem.querySelector('h4').textContent,
                price: searchResultItem.querySelector('.price').textContent,
                image: searchResultItem.querySelector('img').src,
                quantity: 1
            };

            // Add to cart
            if (goChoose(productId)) return;
            const existingItem = cartItems.find(item => item.id === productId && !item.color);
            const lim = cartLimit({ id: productId, color: '' });
            if ((existingItem ? existingItem.quantity : 0) + 1 > lim) { showNotification(lim <= 0 ? 'This watch is sold out' : `Only ${lim} in stock`, 'error'); return; }
            if (existingItem) {
                existingItem.quantity += 1;
            } else {
                cartItems.push(product);
            }

            updateCart();
            showNotification('Added to cart!', 'success');
            
            // Show feedback
            addToCartBtn.innerHTML = '<i class="fas fa-check"></i> Added';
            addToCartBtn.style.background = '#28a745';
            setTimeout(() => {
                addToCartBtn.innerHTML = '<i class="fas fa-shopping-cart"></i> Add';
                addToCartBtn.style.background = '';
            }, 2000);
        } else {
            // Handle clicking on the search result item
            // You can add navigation to product detail page here
            console.log('Product clicked:', searchResultItem.dataset.id);
        }
    });

    // NEW: clicking a search result (photo, name, price or empty space) opens that product's details page.
    // The "Add" button keeps working as before (handled above).
    searchOverlay.addEventListener('click', (e) => {
        const item = e.target.closest('.search-result-item');
        if (!item || e.target.closest('.add-to-cart-btn')) return;
        const card = document.querySelector('.product-card[data-id="' + item.dataset.id + '"]');
        const link = card && card.querySelector('h3 a, .pc-media a');
        window.location.href = (link && link.getAttribute('href')) || '/product/' + item.dataset.id;
    });

    // Profile Toggle
    const profileButton = document.querySelector('.fa-user').parentElement;
    const profileMenu = document.createElement('div');
    profileMenu.className = 'profile-menu';
    profileMenu.innerHTML = `
        <div class="profile-container">
            <a href="#">My Profile</a>
            <a href="#">Orders</a>
            <a href="#">Settings</a>
            <a href="#">Logout</a>
        </div>
    `;
    document.body.appendChild(profileMenu);

    profileButton.addEventListener('click', () => {
        if (isAuthenticated) {
            showProfilePage();
            profileMenu.classList.remove('active');
        } else {
            showLoginForm();
        }
    });

    // Close menus when clicking outside
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.profile-menu') && !e.target.closest('.fa-user')) {
            profileMenu.classList.remove('active');
        }
        if (!e.target.closest('.search-overlay') && !e.target.closest('.fa-search')) {
            searchOverlay.classList.remove('active');
        }
        if (!e.target.closest('.mobile-menu') && !e.target.closest('.menu-toggle')) {
            mobileMenuOverlay.classList.remove('active');
        }
    });

    // Cart functionality
    const cartButton = document.querySelector('.fa-shopping-cart').parentElement;
    const cartOverlay = document.createElement('div');
    cartOverlay.className = 'cart-overlay';
    cartOverlay.innerHTML = `
        <div class="cart-container">
            <h3>Shopping Cart</h3>
            <div class="cart-items"></div>
            <div class="cart-total">
                <span>Total:</span>
                <span>Rs. 0</span>
            </div>
            <button class="checkout-button">Checkout</button>
            <button class="close-cart">&times;</button>
        </div>
    `;
    document.body.appendChild(cartOverlay);

    cartButton.addEventListener('click', () => {
        cartOverlay.classList.add('active');
    });

    cartOverlay.querySelector('.close-cart').addEventListener('click', () => {
        cartOverlay.classList.remove('active');
    });

    // Cart State Management
    let cartItems = JSON.parse(localStorage.getItem('twg_cart') || '[]');
    // stock limit for a cart line (colour-aware). Unknown products (catalogue not loaded) are not limited here; the server checks again at checkout.
    const cartLimit = (item) => { const p = window.TWG_PRODUCTS && window.TWG_PRODUCTS[item.id]; return p ? TWG_API.stockOf(p, item.color) : Infinity; };
    const lineKey = (item) => TWG_API.cartKey(item);
    const goChoose = (id) => { const p = window.TWG_PRODUCTS && window.TWG_PRODUCTS[id]; if (p && TWG_API.hasColors(p)) { if (window.TWG_QV) window.TWG_QV.open(id); else location.href = '/product/' + id; return true; } return false; };
    // used by the quick-view window: adds one line (product + colour + quantity) to the cart, respecting stock
    window.TWG_CART_ADD = (line) => {
        const have = (cartItems.find(i => lineKey(i) === lineKey(line)) || { quantity: 0 }).quantity, lim = cartLimit(line);
        if (have + line.quantity > lim) return { ok: false, have, lim };
        const ex = cartItems.find(i => lineKey(i) === lineKey(line));
        if (ex) ex.quantity += line.quantity; else cartItems.push(line);
        updateCart(); return { ok: true };
    };
    window.TWG_CART_OPEN = () => { try { cartOverlay.classList.add('active'); } catch (e) {} };
    let cartTotal = 0;

    // Add to Cart functionality
    const addToCartButtons = document.querySelectorAll('.add-to-cart');
    const cartItemsContainer = document.querySelector('.cart-items');
    const cartTotalElement = document.querySelector('.cart-total span:last-child');

    function updateCart() {
        localStorage.setItem('twg_cart', JSON.stringify(cartItems));
        cartItemsContainer.innerHTML = cartItems.map(item => `
            <div class="cart-item">
                <img src="${item.image}" alt="${item.name}">
                <div class="cart-item-details">
                    <h4>${item.name}</h4>
                    ${item.color ? `<small class="cart-color">Colour: ${item.color}</small>` : ''}
                    <p class="price">${item.price}</p>
                    ${item.quantity >= cartLimit(item) ? `<small class="cart-max">Max available: ${cartLimit(item)}</small>` : ''}
                </div>
                <div class="cart-item-actions">
                    <button class="quantity-btn" data-action="decrease">-</button>
                    <span>${item.quantity}</span>
                    <button class="quantity-btn" data-action="increase" ${item.quantity >= cartLimit(item) ? 'disabled aria-disabled="true"' : ''}>+</button>
                    <button class="remove-item" data-id="${lineKey(item)}">&times;</button>
                </div>
            </div>
        `).join('');

        cartTotal = cartItems.reduce((total, item) => {
            return total + (TWG_API.num(item.price) * item.quantity);
        }, 0);

        cartTotalElement.textContent = TWG_API.money(cartTotal);
        
        // Update cart badge
        const cartBadge = document.querySelector('.fa-shopping-cart').parentElement.querySelector('.badge');
        const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);
        cartBadge.textContent = totalItems;
    }

    addToCartButtons.forEach(button => {
        button.addEventListener('click', (e) => {
            const product = e.target.closest('.product-card');
            const productId = product.dataset.id || Date.now();
            if (goChoose(productId)) return;                          // watches with colours: choose the colour on the product page
            const productName = product.querySelector('h3').textContent;
            const productPrice = product.querySelector('.price').textContent;
            const productImage = product.querySelector('img').src;

            const existingItem = cartItems.find(item => item.id === productId && !item.color);
            const have = existingItem ? existingItem.quantity : 0;
            const lim = cartLimit({ id: productId, color: '' });
            if (have + 1 > lim) {
                showNotification(lim <= 0 ? 'This watch is sold out' : `Only ${lim} in stock — you already have ${have} in your cart`, 'error');
                cartOverlay.classList.add('active');
                return;
            }

            if (existingItem) {
                existingItem.quantity += 1;
            } else {
                cartItems.push({
                    id: productId,
                    name: productName,
                    price: productPrice,
                    image: productImage,
                    quantity: 1
                });
            }

            updateCart();

            // Show feedback
            button.textContent = 'Added!';
            button.classList.add('added');
            setTimeout(() => {
                button.textContent = 'Add to Cart';
                button.classList.remove('added');
            }, 2000);

            // Open cart overlay
            cartOverlay.classList.add('active');
        });
    });

    // Cart item quantity and removal
    cartItemsContainer.addEventListener('click', (e) => {
        const button = e.target;
        if (button.classList.contains('quantity-btn')) {
            const action = button.dataset.action;
            const cartItem = button.closest('.cart-item');
            const itemKey = cartItem.querySelector('.remove-item').dataset.id;
            const item = cartItems.find(item => lineKey(item) === itemKey);
            if (!item) return;

            if (action === 'increase') {
                const lim = cartLimit(item);
                if (item.quantity + 1 > lim) { showNotification(`Only ${lim} in stock`, 'error'); return; }
                item.quantity += 1;
            } else if (action === 'decrease') {
                item.quantity = Math.max(0, item.quantity - 1);
                if (item.quantity === 0) {
                    cartItems = cartItems.filter(i => lineKey(i) !== itemKey);
                }
            }
            updateCart();
        } else if (button.classList.contains('remove-item')) {
            const itemKey = button.dataset.id;
            cartItems = cartItems.filter(item => lineKey(item) !== itemKey);
            updateCart();
        }
    });

    // Checkout button
    const checkoutButton = document.querySelector('.checkout-button');
    checkoutButton.addEventListener('click', () => {
        if (cartItems.length === 0) {
            showNotification('Your cart is empty', 'error');
            return;
        }
        location.href = '/checkout';
    });

    // Add CSS for the added animation
    const style = document.createElement('style');
    style.textContent = `
        .cart-item {
            display: flex;
            align-items: center;
            padding: 1rem;
            border-bottom: 1px solid #eee;
        }

        .cart-item img {
            width: 50px;
            height: 50px;
            object-fit: cover;
            border-radius: 4px;
            margin-right: 1rem;
        }

        .cart-item-details {
            flex: 1;
        }

        .cart-item-actions {
            display: flex;
            align-items: center;
            gap: 0.5rem;
        }

        .quantity-btn {
            background: #eee;
            border: none;
            width: 24px;
            height: 24px;
            border-radius: 12px;
            cursor: pointer;
        }

        .remove-item {
            color: #ff4444;
            border: none;
            background: none;
            cursor: pointer;
            font-size: 1.25rem;
        }

        .add-to-cart.added {
            background-color: #28a745;
        }
    `;
    document.head.appendChild(style);

    // Handle sorting
    const sortSelect = document.querySelector('.sort-select');
    sortSelect?.addEventListener('change', (e) => {
        const sortValue = e.target.value;
        // Implement sorting logic
        console.log(`Sorting by: ${sortValue}`);
    });

    // User Authentication State
    let isAuthenticated = false;
    updateCart();
    window.__clearCart = () => { cartItems.length = 0; updateCart(); };
    window.showNotification = showNotification;
    let currentUser = null;

    // Update profile menu based on auth state
    function updateProfileMenu() {
        if (isAuthenticated && currentUser) {
            profileMenu.innerHTML = `
                <div class="profile-container">
                    <div class="user-profile-header">
                        <div class="user-avatar">
                            <img src="${currentUser.avatar || 'assets/images/default-avatar.svg'}" alt="Profile">
                            <span class="user-name">${currentUser.name}</span>
                            <span class="user-email">${currentUser.email}</span>
                        </div>
                    </div>
                    <div class="profile-menu-items">
                        <a href="#" class="profile-menu-item" data-action="profile">
                            <i class="fas fa-user"></i>
                            My Profile
                        </a>
                        <a href="#" class="profile-menu-item" data-action="orders">
                            <i class="fas fa-shopping-bag"></i>
                            My Orders
                        </a>
                        <a href="#" class="profile-menu-item" data-action="wishlist">
                            <i class="fas fa-heart"></i>
                            Wishlist
                        </a>
                        <button class="logout-button">
                            <i class="fas fa-sign-out-alt"></i>
                            Logout
                        </button>
                    </div>
                </div>
            `;

            // Add event listeners for menu items
            profileMenu.querySelectorAll('.profile-menu-item').forEach(item => {
                item.addEventListener('click', (e) => {
                    e.preventDefault();
                    const action = item.dataset.action;
                    if (action === 'profile') {
                        showProfilePage();
                    } else if (action === 'orders') {
                        location.href = '/orders';
                    } else if (action === 'wishlist') {
                        location.href = '/wishlist';
                    }
                    profileMenu.classList.remove('active');
                });
            });

            // Add logout handler
            profileMenu.querySelector('.logout-button').addEventListener('click', logout);
        } else {
            // Reset to login/signup state
            profileMenu.innerHTML = `
                <div class="profile-container">
                    <div class="auth-buttons">
                        <button class="login-btn">Login</button>
                        <button class="signup-btn">Sign Up</button>
                    </div>
                </div>
            `;

            const loginBtn = profileMenu.querySelector('.login-btn');
            const signupBtn = profileMenu.querySelector('.signup-btn');

            loginBtn?.addEventListener('click', () => {
                showLoginForm();
                profileMenu.classList.remove('active');
            });

            signupBtn?.addEventListener('click', () => {
                showSignupForm();
                profileMenu.classList.remove('active');
            });
        }
    }

    // Auth Modal
    const authModal = document.createElement('div');
    authModal.className = 'auth-modal';
    authModal.innerHTML = `
        <div class="auth-container">
            <button class="close-auth">&times;</button>
            <div class="auth-content"></div>
        </div>
    `;
    document.body.appendChild(authModal);

    function showLoginForm() {
        const authContent = authModal.querySelector('.auth-content');
        authContent.innerHTML = `
            <h2>Welcome Back</h2>
            <p class="auth-subtitle">Please login to your account</p>
            <form class="login-form">
                <div class="input-group">
                    <i class="fas fa-envelope"></i>
                    <input type="email" placeholder="Email" required>
                </div>
                <div class="input-group">
                    <i class="fas fa-lock"></i>
                    <input type="password" placeholder="Password" required>
                </div>
                <div class="form-footer">
                    <label class="remember-me">
                        <input type="checkbox"> Remember me
                    </label>
                    <a href="#" class="forgot-password">Forgot Password?</a>
                </div>
                <button type="submit" class="login-button">Login</button>
                <p class="switch-form">Don't have an account? <a href="#" class="switch-to-signup">Sign up</a></p>
            </form>
        `;

        authModal.classList.add('active');
        setupAuthFormListeners();
    }

    function showSignupForm() {
        const authContent = authModal.querySelector('.auth-content');
        authContent.innerHTML = `
            <h2>Create Account</h2>
            <p class="auth-subtitle">Sign up to get started</p>
            <form class="signup-form">
                <div class="input-group">
                    <i class="fas fa-user"></i>
                    <input type="text" placeholder="Full Name" required>
                </div>
                <div class="input-group">
                    <i class="fas fa-envelope"></i>
                    <input type="email" placeholder="Email" required>
                </div>
                <div class="input-group">
                    <i class="fas fa-lock"></i>
                    <input type="password" placeholder="Password" required>
                </div>
                <div class="input-group">
                    <i class="fas fa-lock"></i>
                    <input type="password" placeholder="Confirm Password" required>
                </div>
                <button type="submit" class="signup-button">Create Account</button>
                <p class="switch-form">Already have an account? <a href="#" class="switch-to-login">Login</a></p>
            </form>
        `;

        authModal.classList.add('active');
        setupAuthFormListeners();
    }

    function showForgotForm(prefill) {
        const authContent = authModal.querySelector('.auth-content');
        authContent.innerHTML = `
            <h2>Forgot Password?</h2>
            <p class="auth-subtitle">Enter the email you registered with. We will send you a link to choose a new password.</p>
            <form class="forgot-form">
                <div class="input-group">
                    <i class="fas fa-envelope"></i>
                    <input type="email" placeholder="Email" required value="${String(prefill || '').replace(/"/g, '&quot;')}">
                </div>
                <button type="submit" class="login-button">Send reset link</button>
                <p class="switch-form"><a href="#" class="switch-to-login">Back to login</a></p>
            </form>
        `;
        authModal.classList.add('active');
        setupAuthFormListeners();
        const form = authContent.querySelector('.forgot-form');
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = form.querySelector('button[type="submit"]'); btn.disabled = true; btn.textContent = 'Sending...';
            try {
                const r = await TWG_API.forgot(form.querySelector('[type="email"]').value);
                form.innerHTML = `<div class="forgot-done"><i class="fas fa-envelope-open-text"></i><p>${r.message}</p><a href="#" class="switch-to-login">Back to login</a></div>`;
            } catch (err) { showNotification(err.message, 'error'); btn.disabled = false; btn.textContent = 'Send reset link'; }
        });
    }

    function setupAuthFormListeners() {
        const authContent = authModal.querySelector('.auth-content');
        
        if (!authContent._wired) {                    // attach the link handler only once, however often the form is redrawn
            authContent._wired = true;
            authContent.addEventListener('click', (e) => {
                if (e.target.classList.contains('switch-to-signup')) {
                    e.preventDefault();
                    showSignupForm();
                } else if (e.target.classList.contains('switch-to-login')) {
                    e.preventDefault();
                    showLoginForm();
                } else if (e.target.classList.contains('forgot-password')) {
                    e.preventDefault();
                    showForgotForm(authContent.querySelector('.login-form [type="email"]')?.value);
                }
            });
        }

        const loginForm = authContent.querySelector('.login-form');
        const signupForm = authContent.querySelector('.signup-form');

        const submitAuth = async (form, fn) => {
            const btn = form.querySelector('button[type="submit"]'); const label = btn.textContent;
            btn.disabled = true; btn.textContent = 'Please wait...';
            try { login(await fn()); } catch (err) { showNotification(err.message, 'error'); }
            btn.disabled = false; btn.textContent = label;
        };
        loginForm?.addEventListener('submit', (e) => {
            e.preventDefault();
            submitAuth(loginForm, () => TWG_API.login(loginForm.querySelector('[type="email"]').value, loginForm.querySelector('[type="password"]').value));
        });
        signupForm?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const pws = signupForm.querySelectorAll('[type="password"]');
            if (pws[1] && pws[0].value !== pws[1].value) return showNotification('Passwords do not match', 'error');
            const email = signupForm.querySelector('[type="email"]').value;
            const btn = signupForm.querySelector('button[type="submit"]'), label = btn.textContent;
            btn.disabled = true; btn.textContent = 'Please wait...';
            try {
                await TWG_API.register(signupForm.querySelector('[type="text"]').value, email, pws[0].value);
                showLoginForm();                                                   // account created: now the customer signs in
                const emailBox = authModal.querySelector('.login-form [type="email"]');
                if (emailBox) emailBox.value = email.trim().toLowerCase();
                authModal.querySelector('.login-form [type="password"]')?.focus();
                showNotification('Account created! Please sign in with your email and password.', 'success');
            } catch (err) { showNotification(err.message, 'error'); btn.disabled = false; btn.textContent = label; }
        });
    }

    function login(user) {
        isAuthenticated = true;
        currentUser = { avatar: null, language: 'en', notifications: true, ...user };
        
        // Store fresh user data
        localStorage.setItem('isLoggedIn', 'true');
        localStorage.setItem('userData', JSON.stringify(currentUser));
        
        authModal.classList.remove('active');
        showNotification('Login successful!', 'success');
        updateProfileMenu();
        showProfilePage();
    }

    function logout() {
        // Clear all user data
        isAuthenticated = false;
        currentUser = {
            email: '',
            name: '',
            avatar: null,
            phone: '',
            street: '',
            city: '',
            postalCode: '',
            country: '',
            language: 'en',
            notifications: false
        };
        
        // Clear localStorage
        ['userData', 'isLoggedIn'].forEach(k => localStorage.removeItem(k)); TWG_API.logout();
        
        // Reset UI
        updateProfileMenu();
        
        // Close profile page if open
        const profilePage = document.querySelector('.profile-sidebar');
        if (profilePage) {
            profilePage.classList.remove('active');
            setTimeout(() => {
                profilePage.remove();
            }, 300);
        }
        
        // Show notification
        showNotification('Logged out successfully!', 'success');
    }

    // Close auth modal
    authModal.querySelector('.close-auth').addEventListener('click', () => {
        authModal.classList.remove('active');
    });

    // Initialize profile menu
    updateProfileMenu();

    // Add CSS for auth components
    const authStyles = document.createElement('style');
    authStyles.textContent = `
        .auth-modal {
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100vh;
            background: rgba(0, 0, 0, 0.8);
            display: none;
            justify-content: center;
            align-items: center;
            z-index: 2000;
        }

        .auth-modal.active {
            display: flex;
        }

        .auth-container {
            background: white;
            padding: 2.5rem;
            border-radius: 12px;
            width: 90%;
            max-width: 400px;
            position: relative;
        }

        .close-auth {
            position: absolute;
            top: 1rem;
            right: 1rem;
            font-size: 1.5rem;
            cursor: pointer;
            border: none;
            background: none;
        }

        .auth-content h2 {
            font-size: 1.75rem;
            color: var(--primary-color);
            margin-bottom: 0.5rem;
            text-align: center;
        }

        .auth-subtitle {
            color: var(--secondary-color);
            text-align: center;
            margin-bottom: 1.5rem;
        }

        .input-group {
            position: relative;
            margin-bottom: 1rem;
        }

        .input-group i {
            position: absolute;
            left: 1rem;
            top: 50%;
            transform: translateY(-50%);
            color: var(--secondary-color);
        }

        .input-group input {
            width: 100%;
            padding: 0.75rem 1rem 0.75rem 2.5rem;
            border: 1px solid #ddd;
            border-radius: 8px;
            font-size: 1rem;
            transition: border-color 0.2s;
        }

        .input-group input:focus {
            border-color: var(--accent-color);
            outline: none;
        }

        .form-footer {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 1rem;
        }

        .remember-me {
            display: flex;
            align-items: center;
            gap: 0.5rem;
            color: var(--secondary-color);
        }

        .forgot-password {
            color: var(--accent-color);
            text-decoration: none;
            font-size: 0.875rem;
        }

        .login-button, .signup-button {
            width: 100%;
            padding: 0.875rem;
            background: var(--accent-color);
            color: white;
            border: none;
            border-radius: 8px;
            font-size: 1rem;
            font-weight: 500;
            cursor: pointer;
            transition: background-color 0.2s;
        }

        .login-button:hover, .signup-button:hover {
            background-color: #0056b3;
        }

        .switch-form {
            text-align: center;
            margin-top: 1rem;
            color: var(--secondary-color);
        }

        .switch-form a {
            color: var(--accent-color);
            text-decoration: none;
            font-weight: 500;
        }

        .switch-form a:hover {
            text-decoration: underline;
        }

        .user-profile-header {
            padding: 1rem;
            border-bottom: 1px solid #eee;
            text-align: center;
        }

        .user-avatar {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 0.5rem;
        }

        .user-avatar img {
            width: 60px;
            height: 60px;
            border-radius: 50%;
            object-fit: cover;
            border: 2px solid var(--accent-color);
        }

        .user-name {
            font-weight: 600;
            color: var(--primary-color);
            font-size: 1.1rem;
        }

        .user-email {
            color: var(--secondary-color);
            font-size: 0.875rem;
        }

        .profile-menu-items {
            padding: 0.5rem;
        }

        .profile-menu-item {
            display: flex;
            align-items: center;
            gap: 0.75rem;
            padding: 0.75rem 1rem;
            color: var(--primary-color);
            text-decoration: none;
            transition: background-color 0.2s;
            border-radius: 6px;
        }

        .profile-menu-item:hover {
            background-color: #f5f5f5;
        }

        .profile-menu-item i {
            color: var(--accent-color);
            width: 20px;
        }

        .logout-button {
            width: 100%;
            display: flex;
            align-items: center;
            gap: 0.75rem;
            padding: 0.75rem 1rem;
            margin-top: 0.5rem;
            color: #ff4444;
            background: none;
            border: none;
            cursor: pointer;
            font-size: 1rem;
            border-radius: 6px;
        }

        .logout-button:hover {
            background-color: #fff5f5;
        }

        .notification {
            position: fixed;
            top: 1rem;
            right: 1rem;
            padding: 1rem;
            border-radius: 8px;
            background: white;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
            display: flex;
            align-items: center;
            gap: 0.5rem;
            animation: slideIn 0.3s ease;
            z-index: 3000;
        }

        .notification.success {
            border-left: 4px solid #28a745;
        }

        .notification.success i {
            color: #28a745;
        }

        @keyframes slideIn {
            from {
                transform: translateX(100%);
                opacity: 0;
            }
            to {
                transform: translateX(0);
                opacity: 1;
            }
        }
    `;
    document.head.appendChild(authStyles);

    // Add notification function
    function showNotification(message, type = 'success') {
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.innerHTML = `
            <i class="fas ${type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'}"></i>
            ${message}
        `;
        document.body.appendChild(notification);

        // Remove notification after 3 seconds
        setTimeout(() => {
            notification.classList.add('fade-out');
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }

    // Check for existing session and user data
    const savedUser = localStorage.getItem('userData');
    if (TWG_API.token() && localStorage.getItem('isLoggedIn') === 'true') {
        if (savedUser) {
            isAuthenticated = true;
            currentUser = JSON.parse(savedUser);
            updateProfileMenu();
        }
        // always refresh from the server, so the profile is identical on every device
        TWG_API.me().then(({ user }) => {
            isAuthenticated = true;
            currentUser = { avatar: '', language: 'en', notifications: true, ...user };
            updateUserData();
            updateProfileMenu();
        }).catch((err) => {
            if (!/sign in|not found/i.test(err.message)) return;   // ignore plain network errors
            isAuthenticated = false; currentUser = null;
            ['userData', 'isLoggedIn'].forEach(k => localStorage.removeItem(k));
            TWG_API.logout(); updateProfileMenu();
        });
    }

    // Update the showProfilePage function with scroll button and improved functionality
    function showProfilePage() {
        const profilePage = document.createElement('div');
        profilePage.className = 'profile-sidebar';
        profilePage.innerHTML = `
            <div class="profile-sidebar-container">
                <div class="profile-sidebar-header">
                    <h2>My Profile</h2>
                    <button class="close-profile">&times;</button>
                </div>
                
                <div class="profile-content">
                    <div class="profile-header">
                        <div class="profile-avatar-container">
                            <img src="${currentUser.avatar || 'assets/images/default-avatar.svg'}" alt="Profile" id="profile-avatar">
                            <button class="change-avatar-btn">
                                <i class="fas fa-camera"></i>
                            </button>
                            <input type="file" id="avatar-upload" accept="image/*" hidden>
                        </div>
                        <h3>${currentUser.name}</h3>
                        <p>${currentUser.email}</p>
                    </div>

                    <div class="profile-sections">
                        <div class="profile-quick">
                            <button type="button" class="quick-orders"><i class="fas fa-shopping-bag"></i> My Orders</button>
                            <button type="button" class="quick-wish"><i class="fas fa-heart"></i> Wishlist</button>
                        </div>
                        <div class="profile-nav-tabs">
                            <button class="tab-btn active" data-tab="personal">Personal Info</button>
                            <button class="tab-btn" data-tab="address">Address</button>
                            <button class="tab-btn" data-tab="settings">Settings</button>
                        </div>

                        <form class="profile-edit-form">
                            <div class="tab-content active" data-tab="personal">
                                <h3>Personal Information</h3>
                                <div class="form-group">
                                    <label>Full Name</label>
                                    <input type="text" name="name" value="${currentUser.name}" required>
                                </div>
                                <div class="form-group">
                                    <label>Email</label>
                                    <input type="email" name="email" value="${currentUser.email}" readonly title="Email cannot be changed" style="opacity:.7;cursor:not-allowed">
                                </div>
                                <div class="form-group">
                                    <label>Phone Number</label>
                                    <input type="tel" name="phone" value="${currentUser.phone || ''}" placeholder="Add phone number">
                                </div>
                            </div>
                            
                            <div class="tab-content" data-tab="address">
                                <h3>Address Information</h3>
                                <div class="form-group">
                                    <label>Street Address</label>
                                    <input type="text" name="street" value="${currentUser.street || ''}" placeholder="Enter street address">
                                </div>
                                <div class="form-row">
                                    <div class="form-group">
                                        <label>City</label>
                                        <input type="text" name="city" value="${currentUser.city || ''}" placeholder="Enter city">
                                    </div>
                                    <div class="form-group">
                                        <label>Postal Code</label>
                                        <input type="text" name="postalCode" value="${currentUser.postalCode || ''}" placeholder="Enter postal code">
                                    </div>
                                </div>
                                <div class="form-group">
                                    <label>Country</label>
                                    <input type="text" name="country" value="${currentUser.country || ''}" placeholder="Enter country">
                                </div>
                            </div>

                            <div class="tab-content" data-tab="settings">
                                <h3>Account Settings</h3>
                                <div class="form-group">
                                    <label>Language</label>
                                    <select name="language">
                                        <option value="en" ${currentUser.language === 'en' ? 'selected' : ''}>English</option>
                                        <option value="es" ${currentUser.language === 'es' ? 'selected' : ''}>Spanish</option>
                                        <option value="fr" ${currentUser.language === 'fr' ? 'selected' : ''}>French</option>
                                    </select>
                                </div>
                                <div class="form-group">
                                    <label class="checkbox-label">
                                        <input type="checkbox" name="notifications" ${currentUser.notifications !== false ? 'checked' : ''}>
                                        Enable Email Notifications
                                    </label>
                                    <small class="field-hint">We email you when your order status changes (processing, shipped, delivered) and when your account is signed in. Order confirmations are always sent.</small>
                                </div>
                            </div>

                            <div class="logout-section">
                                <button class="logout-btn">
                                    <i class="fas fa-sign-out-alt"></i>
                                    Logout
                                </button>
                            </div>

                            <div class="form-actions">
                                <button type="submit" class="save-profile-btn">Save Changes</button>
                            </div>
                        </form>
                    </div>
                </div>

                <button class="scroll-top-btn" style="display: none;">
                    <i class="fas fa-arrow-up"></i>
                </button>
            </div>
        `;

        // Add these styles
        const additionalStyles = document.createElement('style');
        additionalStyles.textContent = `
            .profile-nav-tabs {
                display: flex;
                gap: 1rem;
                margin-bottom: 1.5rem;
                border-bottom: 1px solid #eee;
                padding-bottom: 0.5rem;
            }

            .tab-btn {
                padding: 0.5rem 1rem;
                border: none;
                background: none;
                color: var(--secondary-color);
                cursor: pointer;
                font-size: 0.875rem;
                position: relative;
            }

            .tab-btn.active {
                color: var(--accent-color);
            }

            .tab-btn.active::after {
                content: '';
                position: absolute;
                bottom: -0.5rem;
                left: 0;
                width: 100%;
                height: 2px;
                background: var(--accent-color);
            }

            .tab-content {
                display: none;
            }

            .tab-content.active {
                display: block;
            }

            .scroll-top-btn {
                position: fixed;
                bottom: 1rem;
                right: 1rem;
                width: 40px;
                height: 40px;
                border-radius: 50%;
                background: var(--accent-color);
                color: white;
                border: none;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                opacity: 0;
                transition: opacity 0.3s;
                z-index: 1000;
            }

            .scroll-top-btn.visible {
                opacity: 1;
            }

            .form-actions {
                position: sticky;
                bottom: 0;
                background: white;
                padding: 1rem 0;
                border-top: 1px solid #eee;
                margin-top: 2rem;
            }

            .checkbox-label {
                display: flex;
                align-items: center;
                gap: 0.5rem;
                cursor: pointer;
            }

            .checkbox-label input {
                width: auto;
            }
        `;
        document.head.appendChild(additionalStyles);

        document.body.appendChild(profilePage);

        // Show profile sidebar with slight delay for smooth animation
        requestAnimationFrame(() => {
            profilePage.classList.add('active');
        });

        // Handle tabs
        const tabButtons = profilePage.querySelectorAll('.tab-btn');
        const tabContents = profilePage.querySelectorAll('.tab-content');

        tabButtons.forEach(button => {
            button.addEventListener('click', () => {
                const tab = button.dataset.tab;
                
                tabButtons.forEach(btn => btn.classList.remove('active'));
                tabContents.forEach(content => content.classList.remove('active'));
                
                button.classList.add('active');
                profilePage.querySelector(`.tab-content[data-tab="${tab}"]`).classList.add('active');
            });
        });

        // Handle scroll button
        const scrollBtn = profilePage.querySelector('.scroll-top-btn');
        const profileContent = profilePage.querySelector('.profile-content');

        profileContent.addEventListener('scroll', () => {
            if (profileContent.scrollTop > 200) {
                scrollBtn.style.display = 'flex';
                scrollBtn.classList.add('visible');
            } else {
                scrollBtn.classList.remove('visible');
                setTimeout(() => {
                    if (!scrollBtn.classList.contains('visible')) {
                        scrollBtn.style.display = 'none';
                    }
                }, 300);
            }
        });

        scrollBtn.addEventListener('click', () => {
            profileContent.scrollTo({
                top: 0,
                behavior: 'smooth'
            });
        });

        // Handle close button
        const closeBtn = profilePage.querySelector('.close-profile');
        closeBtn.addEventListener('click', () => {
            profilePage.classList.remove('active');
            setTimeout(() => {
                profilePage.remove();
            }, 300);
        });

        // Add escape key handler
        document.addEventListener('keydown', function closeOnEscape(e) {
            if (e.key === 'Escape') {
                closeBtn.click();
                document.removeEventListener('keydown', closeOnEscape);
            }
        });

        // Handle avatar upload
        const avatarUpload = profilePage.querySelector('#avatar-upload');
        const changeAvatarBtn = profilePage.querySelector('.change-avatar-btn');
        const profileAvatar = profilePage.querySelector('#profile-avatar');

        changeAvatarBtn.addEventListener('click', () => {
            avatarUpload.click();
        });

        avatarUpload.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                // Add loading state
                changeAvatarBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
                changeAvatarBtn.disabled = true;

                const reader = new FileReader();
                reader.onload = (e) => {
                    const newAvatar = e.target.result;
                    
                    // Create an image to check dimensions
                    const img = new Image();
                    img.onload = () => {
                        // Resize if needed
                        const maxSize = 500; // max dimension
                        let width = img.width;
                        let height = img.height;

                        if (width > maxSize || height > maxSize) {
                            const canvas = document.createElement('canvas');
                            const ctx = canvas.getContext('2d');

                            if (width > height) {
                                height = (height / width) * maxSize;
                                width = maxSize;
                            } else {
                                width = (width / height) * maxSize;
                                height = maxSize;
                            }

                            canvas.width = width;
                            canvas.height = height;
                            ctx.drawImage(img, 0, 0, width, height);
                            
                            // Convert to base64
                            const resizedAvatar = canvas.toDataURL('image/jpeg', 0.8);
                            updateAvatar(resizedAvatar);
                        } else {
                            updateAvatar(newAvatar);
                        }

                        // Reset loading state
                        changeAvatarBtn.innerHTML = '<i class="fas fa-camera"></i>';
                        changeAvatarBtn.disabled = false;

                        // Show success message
                        showNotification('Profile picture updated successfully!', 'success');
                    };
                    img.src = newAvatar;
                };

                reader.onerror = () => {
                    // Handle error
                    changeAvatarBtn.innerHTML = '<i class="fas fa-camera"></i>';
                    changeAvatarBtn.disabled = false;
                    showNotification('Failed to upload image. Please try again.', 'error');
                };

                reader.readAsDataURL(file);
            }
        });

        // Add styles for loading state
        const avatarStyles = document.createElement('style');
        avatarStyles.textContent = `
            .change-avatar-btn:disabled {
                opacity: 0.7;
                cursor: not-allowed;
            }

            .notification.error {
                border-left: 4px solid #ff4444;
            }

            .notification.error i {
                color: #ff4444;
            }

            @keyframes spin {
                from { transform: rotate(0deg); }
                to { transform: rotate(360deg); }
            }

            .fa-spinner {
                animation: spin 1s linear infinite;
            }
        `;
        document.head.appendChild(avatarStyles);

        // Handle form submission
        const profileForm = profilePage.querySelector('.profile-edit-form');
        profileForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(profileForm);
            const btn = profileForm.querySelector('.save-profile-btn');
            if (btn) btn.disabled = true;
            try {
                const { user } = await TWG_API.updateProfile({
                    name: formData.get('name'),
                    phone: formData.get('phone'),
                    street: formData.get('street'),
                    city: formData.get('city'),
                    postalCode: formData.get('postalCode'),
                    country: formData.get('country'),
                    language: formData.get('language'),
                    notifications: formData.get('notifications') === 'on'
                });
                currentUser = { ...currentUser, ...user };
                updateUserData();
                showNotification('Profile saved!', 'success');
                profilePage.classList.remove('active');
                setTimeout(() => { profilePage.remove(); }, 300);
            } catch (err) {
                showNotification(err.message, 'error');
                if (btn) btn.disabled = false;
            }
        });

        // Add logout button handler
        const logoutBtn = profilePage.querySelector('.logout-btn');
        logoutBtn.addEventListener('click', () => {
            logout();
            profilePage.classList.remove('active');
            setTimeout(() => {
                profilePage.remove();
            }, 300);
        });
    }

    // Update user data in localStorage and UI
    function updateUserData() {
        localStorage.setItem('userData', JSON.stringify(currentUser));
        updateProfileMenu();
    }

    // Update the profile styles first
    const profileStyles = document.createElement('style');
    profileStyles.textContent = `
        .profile-sidebar {
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100vh;
            background: white;
            z-index: 2000;
            transform: translateY(-100%);
            transition: transform 0.3s ease;
        }

        .profile-sidebar.active {
            transform: translateY(0);
        }

        .profile-sidebar-container {
            height: 100%;
            display: flex;
            flex-direction: column;
            max-width: 1200px;
            margin: 0 auto;
        }

        .profile-sidebar-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 1.25rem 2rem;
            border-bottom: 1px solid #eee;
            background: white;
            position: sticky;
            top: 0;
            z-index: 10;
        }

        .profile-sidebar-header h2 {
            font-size: 1.25rem;
            font-weight: 600;
            color: var(--primary-color);
        }

        .close-profile {
            background: none;
            border: none;
            font-size: 1.5rem;
            color: var(--secondary-color);
            cursor: pointer;
            padding: 0.5rem;
            border-radius: 50%;
            transition: background-color 0.2s;
        }

        .close-profile:hover {
            background-color: #f5f5f5;
        }

        .profile-content {
            flex: 1;
            overflow-y: auto;
            padding: 2rem;
            background: #f8f9fa;
        }

        .profile-header {
            text-align: center;
            margin-bottom: 2rem;
            background: white;
            padding: 3rem 2rem;
            border-radius: 12px;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
            max-width: 800px;
            margin: 0 auto 2rem;
        }

        .profile-avatar-container {
            position: relative;
            width: 120px;
            height: 120px;
            margin: 0 auto 1.5rem;
        }

        .profile-avatar-container img {
            width: 100%;
            height: 100%;
            border-radius: 50%;
            object-fit: cover;
            border: 4px solid var(--accent-color);
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
        }

        .change-avatar-btn {
            position: absolute;
            bottom: 0;
            right: 0;
            background: var(--accent-color);
            color: white;
            width: 36px;
            height: 36px;
            border-radius: 50%;
            border: 3px solid white;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
            transition: transform 0.2s;
        }

        .change-avatar-btn:hover {
            transform: scale(1.1);
        }

        .profile-header h3 {
            font-size: 1.5rem;
            color: var(--primary-color);
            margin: 0 0 0.5rem;
        }

        .profile-header p {
            color: var(--secondary-color);
            font-size: 0.875rem;
        }

        .profile-sections {
            background: white;
            border-radius: 12px;
            padding: 2rem;
            max-width: 800px;
            margin: 0 auto;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
        }

        .profile-nav-tabs {
            display: flex;
            gap: 1rem;
            margin-bottom: 1.5rem;
            border-bottom: 1px solid #eee;
            padding-bottom: 0.5rem;
        }

        .tab-btn {
            padding: 0.75rem 1.25rem;
            border: none;
            background: none;
            color: var(--secondary-color);
            cursor: pointer;
            font-size: 0.875rem;
            position: relative;
            transition: color 0.2s;
        }

        .tab-btn:hover {
            color: var(--accent-color);
        }

        .tab-btn.active {
            color: var(--accent-color);
            font-weight: 600;
        }

        .tab-btn.active::after {
            content: '';
            position: absolute;
            bottom: -0.5rem;
            left: 0;
            width: 100%;
            height: 2px;
            background: var(--accent-color);
            border-radius: 2px;
        }

        .form-group {
            margin-bottom: 1.5rem;
        }

        .form-group label {
            display: block;
            margin-bottom: 0.5rem;
            color: var(--secondary-color);
            font-size: 0.875rem;
            font-weight: 500;
        }

        .form-group input,
        .form-group select {
            width: 100%;
            padding: 0.875rem;
            border: 1px solid #ddd;
            border-radius: 8px;
            font-size: 0.875rem;
            transition: border-color 0.2s;
            background: #f8f9fa;
        }

        .form-group input:focus,
        .form-group select:focus {
            outline: none;
            border-color: var(--accent-color);
            box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.1);
        }

        .form-row {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 1rem;
        }

        .save-profile-btn {
            width: 100%;
            padding: 1rem;
            background: var(--accent-color);
            color: white;
            border: none;
            border-radius: 8px;
            font-size: 1rem;
            font-weight: 500;
            cursor: pointer;
            transition: background-color 0.2s, transform 0.2s;
        }

        .save-profile-btn:hover {
            background-color: #0056b3;
            transform: translateY(-1px);
        }

        .save-profile-btn:active {
            transform: translateY(0);
        }

        .form-actions {
            position: sticky;
            bottom: 0;
            background: white;
            padding: 1rem;
            border-top: 1px solid #eee;
            margin-top: 2rem;
            box-shadow: 0 -2px 8px rgba(0, 0, 0, 0.05);
        }

        .checkbox-label {
            display: flex;
            align-items: center;
            gap: 0.75rem;
            cursor: pointer;
            padding: 0.5rem;
            border-radius: 6px;
            transition: background-color 0.2s;
        }

        .checkbox-label:hover {
            background-color: #f8f9fa;
        }

        .checkbox-label input {
            width: 18px;
            height: 18px;
            accent-color: var(--accent-color);
        }

        @media (max-width: 768px) {
            .profile-content {
                padding: 1rem;
            }

            .profile-header {
                padding: 2rem 1rem;
            }

            .profile-sections {
                padding: 1.5rem;
            }

            .profile-sidebar-header {
                padding: 1rem;
            }
        }
    `;
    document.head.appendChild(profileStyles);

    // Add this function to handle avatar updates
    async function updateAvatar(newAvatar) {
        try {
            const { user } = await TWG_API.updateProfile({ avatar: newAvatar });
            currentUser = { ...currentUser, ...user };
        } catch (err) { showNotification(err.message, 'error'); return; }
        updateUserData();
        
        // Update all instances of the user's avatar
        const profileMenuAvatar = document.querySelector('.user-avatar img');
        const profilePageAvatar = document.querySelector('#profile-avatar');
        
        if (profileMenuAvatar) {
            profileMenuAvatar.src = newAvatar;
        }
        
        if (profilePageAvatar) {
            profilePageAvatar.src = newAvatar;
        }
    }

    // Initialize wishlist items from localStorage
    let wishlistItems = JSON.parse(localStorage.getItem('wishlist')) || [];
    
    // Create wishlist overlay
    const wishlistOverlay = document.createElement('div');
    wishlistOverlay.className = 'wishlist-overlay';
    wishlistOverlay.innerHTML = `
        <div class="wishlist-content">
            <div class="wishlist-header">
                <h2>My Wishlist</h2>
                <button class="close-wishlist">&times;</button>
            </div>
            <div class="wishlist-items"></div>
        </div>
    `;
    document.body.appendChild(wishlistOverlay);

    // Add wishlist button click handler
    const wishlistButton = document.querySelector('.fa-heart').parentElement;
    wishlistButton.addEventListener('click', () => {
        location.href = '/wishlist'; return;
        wishlistOverlay.classList.add('active');
        updateWishlistDisplay();
    });

    // Close wishlist overlay
    wishlistOverlay.querySelector('.close-wishlist').addEventListener('click', () => {
        wishlistOverlay.classList.remove('active');
    });

    // Global function to toggle wishlist
    window.toggleWishlist = function(productId, name, price, image) {
        const existingIndex = wishlistItems.findIndex(item => item.id === productId);
        const wishlistBtn = document.querySelector(`.product-card[data-id="${productId}"] .wishlist-btn`);
        const wishlistBadge = document.querySelector('.fa-heart').parentElement.querySelector('.badge');
        
        if (existingIndex === -1) {
            // Add to wishlist
            wishlistItems.push({
                id: productId,
                name: name,
                price: price,
                image: image
            });
            if (wishlistBtn) {
                wishlistBtn.classList.add('active');
            }
            showNotification('Added to wishlist', 'success');
        } else {
            // Remove from wishlist
            wishlistItems.splice(existingIndex, 1);
            if (wishlistBtn) {
                wishlistBtn.classList.remove('active');
            }
            showNotification('Removed from wishlist', 'info');
        }

        // Update localStorage
        localStorage.setItem('wishlist', JSON.stringify(wishlistItems));
        
        // Update wishlist count badge
        wishlistBadge.textContent = wishlistItems.length;
        
        // Update wishlist display
        updateWishlistDisplay();
    };

    function updateWishlistDisplay() {
        const wishlistContainer = wishlistOverlay.querySelector('.wishlist-items');
        
        if (wishlistItems.length === 0) {
            wishlistContainer.innerHTML = `
                <div class="empty-wishlist">
                    <i class="fas fa-heart-broken"></i>
                    <p>Your wishlist is empty</p>
                </div>
            `;
        } else {
            wishlistContainer.innerHTML = wishlistItems.map(item => `
                <div class="wishlist-item">
                    <img src="${item.image}" alt="${item.name}">
                    <div class="wishlist-item-info">
                        <h3>${item.name}</h3>
                        <p class="price">${TWG_API.money(item.price)}</p>
                    </div>
                    <button class="remove-from-wishlist" onclick="toggleWishlist(${item.id}, '${item.name}', ${item.price}, '${item.image}')">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            `).join('');
        }
    }

    // Initialize wishlist state
    function initializeWishlist() {
        const wishlistBadge = document.querySelector('.fa-heart').parentElement.querySelector('.badge');
        wishlistBadge.textContent = wishlistItems.length;

        // Set active state for wishlist buttons
        wishlistItems.forEach(item => {
            const wishlistBtn = document.querySelector(`.product-card[data-id="${item.id}"] .wishlist-btn`);
            if (wishlistBtn) {
                wishlistBtn.classList.add('active');
            }
        });
    }

    // Initialize wishlist on page load
    initializeWishlist();

    // Dark Mode Toggle
    function initDarkMode() {
        const darkModeToggle = document.querySelector('.dark-mode-toggle');
        const prefersDarkScheme = window.matchMedia('(prefers-color-scheme: dark)');
        
        // Check for saved theme preference or system preference
        const currentTheme = localStorage.getItem('theme') || 
                            (prefersDarkScheme.matches ? 'dark' : 'light');
        
        // Set initial theme
        document.documentElement.setAttribute('data-theme', currentTheme);
        updateDarkModeIcon(currentTheme === 'dark');
        
        // Toggle theme
        darkModeToggle.addEventListener('click', () => {
            const isCurrentlyDark = document.documentElement.getAttribute('data-theme') === 'dark';
            const newTheme = isCurrentlyDark ? 'light' : 'dark';
            
            document.documentElement.setAttribute('data-theme', newTheme);
            localStorage.setItem('theme', newTheme);
            updateDarkModeIcon(!isCurrentlyDark);
        });
    }

    function updateDarkModeIcon(isDark) {
        const icon = document.querySelector('.dark-mode-toggle i');
        if (isDark) {
            icon.classList.remove('fa-moon');
            icon.classList.add('fa-sun');
        } else {
            icon.classList.remove('fa-sun');
            icon.classList.add('fa-moon');
        }
    }

    // Initialize dark mode when DOM is loaded
    initDarkMode();

    // Create product details overlay
    const productDetailsOverlay = document.createElement('div');
    productDetailsOverlay.className = 'product-details-overlay';
    productDetailsOverlay.innerHTML = `
        <div class="product-details-content">
            <button class="close-details">&times;</button>
            <div class="product-details-container">
                <div class="product-details-image">
                    <img src="" alt="Product Image">
                </div>
                <div class="product-details-info">
                    <h2 class="product-title"></h2>
                    <p class="product-price"></p>
                    <div class="product-description"></div>
                    <div class="product-meta">
                        <div class="stock-status"></div>
                        <div class="sku">SKU: <span></span></div>
                        <div class="category">Category: <span></span></div>
                    </div>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(productDetailsOverlay);

    // Define product descriptions for each product
    const productDescriptions = {
        1: "Experience luxury and innovation with the Alpine Ultra. This premium smartwatch features advanced health monitoring, seamless connectivity, and a stunning gold finish.",
        2: "The Front Runner combines elegance with functionality. Its rose gold mesh band and square face make it a perfect accessory for any occasion.",
        3: "Deep Diver is built for adventure. Water-resistant and durable, it's perfect for active lifestyles and outdoor activities.",
        4: "The Criterium offers precision and style. Its digital display and sleek design make it ideal for both sports and casual wear.",
        5: "Titan brings reliability and elegance together. Classic design meets modern technology in this versatile timepiece.",
        6: "The Haylou Solar is energy-efficient and eco-friendly. Perfect for the environmentally conscious tech enthusiast.",
        7: "Rose Gold edition combines luxury with smart features. Its elegant design makes it perfect for both formal and casual occasions.",
        8: "Dany Classic offers timeless style with modern functionality. A perfect blend of traditional watchmaking and smart technology.",
        9: "The Luna Rose combines elegance with smart technology. This premium ladies' smartwatch features a delicate rose gold finish, health tracking, and customizable watch faces.",
        10: "Stella Glow brings sophistication to your wrist. With its crystal-embellished bezel and slim profile, it's perfect for both casual and formal occasions.",
        11: "Aurora Pearl features a unique mother-of-pearl dial and advanced fitness tracking. Its elegant design is complemented by premium materials and smart features.",
        12: "Crystal Elite offers luxury and functionality. The crystal-studded bezel and premium metal band make it a perfect accessory for the modern woman.",
        13: "Pearl Dream combines classic elegance with modern technology. Features a mother-of-pearl dial, slim profile, and advanced health tracking capabilities.",
        14: "Diamond Bliss showcases luxury at its finest with diamond-studded bezels, premium leather strap, and comprehensive smart features.",
        15: "Sapphire Grace offers durability and style with its sapphire crystal glass, elegant design, and advanced fitness tracking.",
        16: "Ruby Elegance is a limited edition timepiece featuring premium materials, sophisticated design, and cutting-edge smart technology.",
        17: "Galaxy Pro represents the pinnacle of smartwatch innovation. Features a stunning AMOLED display, advanced health monitoring, and seamless connectivity.",
        18: "Quantum X pushes boundaries with its revolutionary features. Includes quantum computing integration, holographic display, and next-gen health tracking.",
        19: "Nova Elite combines futuristic design with cutting-edge technology. Features include AI assistance, advanced fitness tracking, and premium build quality.",
        20: "Stellar Pro sets new standards in smart timepieces. Includes stellar navigation, advanced health metrics, and premium materials.",
        21: "Apex Pro is our flagship smartwatch, featuring premium materials, advanced health tracking, and unmatched performance. Perfect for professionals and tech enthusiasts.",
        22: "Zenith Max combines style with cutting-edge technology. Its sleek design and comprehensive features make it a favorite among our customers.",
        23: "Velocity Ultra offers exceptional value with its advanced fitness tracking, long battery life, and premium build quality. A consistent best-seller.",
        24: "Prime Elite delivers premium features in an elegant package. Its popularity stems from perfect balance of style, functionality, and reliability."
    };

    // Make showProductDetails available globally
    window.showProductDetails = function(productId) {
        const product = getProductDetails(productId);
        if (!product) return;

        // Store current product ID in the overlay
        productDetailsOverlay.dataset.currentProduct = productId;

        const detailsImage = productDetailsOverlay.querySelector('.product-details-image img');
        const detailsTitle = productDetailsOverlay.querySelector('.product-title');
        const detailsPrice = productDetailsOverlay.querySelector('.product-price');
        const detailsDescription = productDetailsOverlay.querySelector('.product-description');
        const stockStatus = productDetailsOverlay.querySelector('.stock-status');
        const skuSpan = productDetailsOverlay.querySelector('.sku span');
        const categorySpan = productDetailsOverlay.querySelector('.category span');

        detailsImage.src = product.image;
        detailsImage.alt = product.name;
        detailsTitle.textContent = product.name;
        detailsPrice.textContent = TWG_API.money(product.price);
        detailsDescription.textContent = (window.TWG_PRODUCTS && window.TWG_PRODUCTS[productId] && window.TWG_PRODUCTS[productId].description) || productDescriptions[productId] || product.description;
        stockStatus.textContent = product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'; stockStatus.style.color = product.stock > 0 ? '' : 'var(--danger)';
        skuSpan.textContent = TWG_API.sku(window.TWG_PRODUCTS && window.TWG_PRODUCTS[productId] ? window.TWG_PRODUCTS[productId] : { id: productId });
        const _p = window.TWG_PRODUCTS && window.TWG_PRODUCTS[productId]; categorySpan.textContent = _p ? ({ men: "Men's Watches", ladies: "Ladies' Watches", couple: 'Couple Watches', new: 'New Arrivals', best: 'Best Sellers' }[_p.category] || 'Smart Watches') : 'Smart Watches';

        // Show the overlay
        productDetailsOverlay.classList.add('active');
    };

    // Close product details
    productDetailsOverlay.querySelector('.close-details').addEventListener('click', () => {
        productDetailsOverlay.classList.remove('active');
    });

    // Close on clicking outside
    productDetailsOverlay.addEventListener('click', (e) => {
        if (e.target === productDetailsOverlay) {
            productDetailsOverlay.classList.remove('active');
        }
    });

    // Helper function to get product details
    function getProductDetails(productId) {
        const productCard = document.querySelector(`.product-card[data-id="${productId}"]`);
        if (!productCard) return null;

        return {
            id: productId,
            name: productCard.querySelector('h3').textContent,
            price: TWG_API.num(productCard.querySelector('.price').textContent),
            image: productCard.querySelector('img').src,
            stock: window.TWG_PRODUCTS && window.TWG_PRODUCTS[productId] ? window.TWG_PRODUCTS[productId].stock : 10
        };
    }

    // Add this after the menu click handlers
    document.querySelectorAll('.menu-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const targetId = item.getAttribute('href').slice(1);
            const targetSection = document.getElementById(targetId);
            
            if (targetSection) {
                mobileMenuOverlay.classList.remove('active');
                document.body.style.overflow = '';
                
                targetSection.scrollIntoView({
                    behavior: 'smooth'
                });
            }
        });
    });

    // Developer modal functionality
    const developerName = document.querySelector('.developer-name');
    const developerModal = document.querySelector('.developer-modal');
    const closeModal = document.querySelector('.close-developer-modal');

    if (developerName && developerModal && closeModal) {
        developerName.addEventListener('click', () => {
            developerModal.classList.add('active');
            document.body.style.overflow = 'hidden';
        });

        closeModal.addEventListener('click', () => {
            developerModal.classList.remove('active');
            document.body.style.overflow = '';
        });

        developerModal.addEventListener('click', (e) => {
            if (e.target === developerModal) {
                developerModal.classList.remove('active');
                document.body.style.overflow = '';
            }
        });

        // Close on escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && developerModal.classList.contains('active')) {
                developerModal.classList.remove('active');
                document.body.style.overflow = '';
            }
        });
    }
});