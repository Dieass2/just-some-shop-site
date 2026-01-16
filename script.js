// Функции для работы с API
const API = {
    async getCurrentUser() {
        try {
            const response = await fetch('/api/user');
            if (!response.ok) throw new Error('Network error');
            return await response.json();
        } catch (error) {
            console.error('Error getting user:', error);
            return { user: null };
        }
    },
    
    async register(userData) {
        const response = await fetch('/api/register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(userData)
        });
        return await response.json();
    },
    
    async login(credentials) {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(credentials)
        });
        return await response.json();
    },
    
    async logout() {
        const response = await fetch('/api/logout', {
            method: 'POST'
        });
        return await response.json();
    },
    
    async getProducts() {
        try {
            const response = await fetch('/api/products');
            if (!response.ok) throw new Error('Network error');
            return await response.json();
        } catch (error) {
            console.error('Error getting products:', error);
            return [];
        }
    },
    
    async searchProducts(query) {
        try {
            const response = await fetch(`/api/products/search?q=${encodeURIComponent(query)}`);
            if (!response.ok) throw new Error('Network error');
            return await response.json();
        } catch (error) {
            console.error('Error searching products:', error);
            return [];
        }
    },
    
    async addProduct(formData) {
        const response = await fetch('/api/products', {
            method: 'POST',
            body: formData
        });
        return await response.json();
    },
    
    async getUserProducts() {
        try {
            const response = await fetch('/api/my-products');
            if (!response.ok) throw new Error('Network error');
            return await response.json();
        } catch (error) {
            console.error('Error getting user products:', error);
            return [];
        }
    }
};

// Обновите функцию createProductElement
const Utils = {
    showMessage(element, message, type = 'success') {
        element.innerHTML = `<div class="message ${type}">${message}</div>`;
        setTimeout(() => {
            element.innerHTML = '';
        }, 5000);
    },
    
    formatPrice(price) {
        const num = parseFloat(price);
        return isNaN(num) ? '0 ₽' : num.toLocaleString('ru-RU') + ' ₽';
    },

    
    createProductElement(product) {
        const productCard = document.createElement('div');
        productCard.className = 'product-card';
        
        // Безопасное извлечение данных
        const productName = product.name || 'Без названия';
        const productDescription = product.description || 'Описание отсутствует';
        const productPrice = product.price || 0;
        const sellerName = product.sellerName || 'Продавец';
        const category = product.category || 'other';
        
        // Обработка изображения
        let imageUrl = '/uploads/placeholder-product.jpg';
        if (product.image && product.image !== 'undefined' && !product.image.includes('undefined')) {
            imageUrl = product.image.startsWith('/') ? product.image : '/' + product.image;
        }
        
        productCard.innerHTML = `
            <div class="product-image">
                <img src="${imageUrl}" alt="${productName}" 
                     onerror="this.src='/uploads/placeholder-product.jpg'">
            </div>
            <div class="product-info">
                <h3>${this.escapeHtml(productName)}</h3>
                <p>${this.escapeHtml(productDescription)}</p>
                <div class="product-price">${this.formatPrice(productPrice)}</div>
                <div class="product-category">
                    <span class="category-tag">${this.escapeHtml(category)}</span>
                </div>
                <div class="product-seller">
                    <div class="seller-avatar">${sellerName.charAt(0).toUpperCase()}</div>
                    <div class="seller-name">${this.escapeHtml(sellerName)}</div>
                </div>
            </div>
        `;
        
        return productCard;
    },
    
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
};

// Управление аутентификацией
const Auth = {
    async updateNavigation() {
        const authLinks = document.getElementById('auth-links');
        if (!authLinks) return;
        
        const user = await API.getCurrentUser();
        
        if (user.user) {
            authLinks.innerHTML = `
                <li><span>👋 Привет, ${user.user.name}</span></li>
                <li><a href="#" id="logoutBtn">🚪 Выйти</a></li>
            `;
            
            document.getElementById('logoutBtn')?.addEventListener('click', async (e) => {
                e.preventDefault();
                await API.logout();
                window.location.href = '/';
            });
        } else {
            authLinks.innerHTML = `
                <li><a href="login.html">🔑 Войти</a></li>
                <li><a href="register.html">📝 Регистрация</a></li>
            `;
        }
    },
    
    async checkAuth() {
        const user = await API.getCurrentUser();
        const protectedPages = ['add-product.html', 'profile.html'];
        const currentPage = window.location.pathname;
        
        if (!user.user && protectedPages.some(page => currentPage.includes(page))) {
            window.location.href = '/login.html';
            return false;
        }
        return true;
    }
};

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', function() {
    Auth.updateNavigation();
    
    // Главная страница
    const productsGrid = document.getElementById('productsGrid');
    if (productsGrid) {
        loadProducts();
        
        const searchButton = document.getElementById('searchButton');
        const searchInput = document.getElementById('searchInput');
        
        if (searchButton && searchInput) {
            searchButton.addEventListener('click', performSearch);
            searchInput.addEventListener('keypress', function(e) {
                if (e.key === 'Enter') performSearch();
            });
        }
        
        document.querySelectorAll('.category-card').forEach(card => {
            card.addEventListener('click', function() {
                const category = this.getAttribute('data-category');
                filterByCategory(category);
            });
        });
    }
    
    // Регистрация
    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
        registerForm.addEventListener('submit', handleRegister);
    }
    
    // Вход
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
    
    // Добавление товара
    const addProductForm = document.getElementById('addProductForm');
    if (addProductForm) {
        Auth.checkAuth().then(isAuthenticated => {
            if (isAuthenticated) {
                addProductForm.addEventListener('submit', handleAddProduct);
            }
        });
    }
    
    // Профиль
    if (window.location.pathname.includes('profile.html')) {
        Auth.checkAuth().then(isAuthenticated => {
            if (isAuthenticated) {
                loadUserProfile();
                document.getElementById('refreshProfile')?.addEventListener('click', loadUserProfile);
            }
        });
    }
});

// Обработчики форм
async function handleRegister(e) {
    e.preventDefault();
    const formData = {
        name: document.getElementById('name').value,
        email: document.getElementById('email').value,
        password: document.getElementById('password').value
    };
    
    const confirmPassword = document.getElementById('confirmPassword').value;
    
    if (formData.password !== confirmPassword) {
        Utils.showMessage(document.getElementById('message'), '❌ Пароли не совпадают', 'error');
        return;
    }
    
    try {
        const result = await API.register(formData);
        if (result.error) {
            Utils.showMessage(document.getElementById('message'), `❌ ${result.error}`, 'error');
        } else {
            Utils.showMessage(document.getElementById('message'), '✅ Регистрация прошла успешно!', 'success');
            setTimeout(() => window.location.href = '/', 1500);
        }
    } catch (error) {
        Utils.showMessage(document.getElementById('message'), '❌ Ошибка регистрации', 'error');
    }
}

async function handleLogin(e) {
    e.preventDefault();
    const formData = {
        email: document.getElementById('email').value,
        password: document.getElementById('password').value
    };
    
    try {
        const result = await API.login(formData);
        if (result.error) {
            Utils.showMessage(document.getElementById('message'), `❌ ${result.error}`, 'error');
        } else {
            Utils.showMessage(document.getElementById('message'), '✅ Вход выполнен успешно!', 'success');
            setTimeout(() => window.location.href = '/', 1500);
        }
    } catch (error) {
        Utils.showMessage(document.getElementById('message'), '❌ Ошибка входа', 'error');
    }
}

async function handleAddProduct(e) {
    e.preventDefault();
    const formData = new FormData(this);
    
    try {
        const result = await API.addProduct(formData);
        if (result.error) {
            Utils.showMessage(document.getElementById('message'), `❌ ${result.error}`, 'error');
        } else {
            Utils.showMessage(document.getElementById('message'), '✅ Товар успешно добавлен!', 'success');
            this.reset();
        }
    } catch (error) {
        Utils.showMessage(document.getElementById('message'), '❌ Ошибка добавления товара', 'error');
    }
}

async function sendMessage() {
    const message = document.getElementById('messageInput').value;
    const statusDiv = document.getElementById('status');
    let tgsend=localStorage.getItem('tg') || '';
    try {
        const response = await fetch('/send-message', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ message, tgsend })
        });
        
        const result = await response.json();
        
        if (result.success) {
            statusDiv.innerHTML = 'Сообщение отправлено!';
            statusDiv.style.color = 'green';
        } else {
            throw new Error(result.error);
        }
    } catch (error) {
        statusDiv.innerHTML = 'Ошибка: ' + error.message;
        statusDiv.style.color = 'red';
    }
}

async function loadProducts() {
    const productsGrid = document.getElementById('productsGrid');
    if (!productsGrid) return;
    
    productsGrid.innerHTML = '<div class="loading">Загрузка товаров...</div>';
    
    try {
        const products = await API.getProducts();
        console.log('Products loaded:', products);
        
        productsGrid.innerHTML = '';
        
        if (!products || products.length === 0) {
            productsGrid.innerHTML = '<p>Товары не найдены</p>';
            return;
        }
        
        products.forEach(product => {
            if (product && product.name) {
                const productElement = Utils.createProductElement(product);
                productsGrid.appendChild(productElement);
            }
        });
    } catch (error) {
        console.error('Error loading products:', error);
        productsGrid.innerHTML = '<p>Ошибка загрузки товаров</p>';
    }
}


async function performSearch() {
    const searchInput = document.getElementById('searchInput');
    const productsGrid = document.getElementById('productsGrid');
    
    if (!searchInput || !productsGrid) return;
    
    const query = searchInput.value.trim();
    if (!query) {
        loadProducts();
        return;
    }
    
    productsGrid.innerHTML = '<div class="loading">🔍 Поиск товаров...</div>';
    
    try {
        const products = await API.searchProducts(query);
        productsGrid.innerHTML = '';
        
        if (products.length === 0) {
            productsGrid.innerHTML = `
                <div class="empty-state" style="grid-column: 1 / -1;">
                    <h3>🔎 Ничего не найдено</h3>
                    <p>Попробуйте изменить запрос поиска</p>
                </div>
            `;
            return;
        }
        
        products.forEach(product => {
            productsGrid.appendChild(Utils.createProductElement(product));
        });
    } catch (error) {
        productsGrid.innerHTML = '<div class="error-state">❌ Ошибка поиска</div>';
    }
}

async function filterByCategory(category) {
    const productsGrid = document.getElementById('productsGrid');
    if (!productsGrid) return;
    
    productsGrid.innerHTML = '<div class="loading">🎯 Фильтрация товаров...</div>';
    
    try {
        const products = await API.getProducts();
        const filteredProducts = products.filter(product => 
            product.category === category
        );
        
        productsGrid.innerHTML = '';
        
        if (filteredProducts.length === 0) {
            productsGrid.innerHTML = `
                <div class="empty-state" style="grid-column: 1 / -1;">
                    <h3>📦 В этой категории товаров нет</h3>
                    <p>Попробуйте другую категорию</p>
                </div>
            `;
            return;
        }
        
        filteredProducts.forEach(product => {
            productsGrid.appendChild(Utils.createProductElement(product));
        });
    } catch (error) {
        productsGrid.innerHTML = '<div class="error-state">❌ Ошибка фильтрации</div>';
    }
}

async function loadUserProfile() {
    const profileHeader = document.getElementById('profileHeader');
    const userProductsGrid = document.getElementById('userProductsGrid');
    
    if (profileHeader) {
        const user = await API.getCurrentUser();
        if (user.user) {
            profileHeader.innerHTML = `
                <div class="profile-avatar">${user.user.name.charAt(0).toUpperCase()}</div>
                <div class="profile-info">
                    <h2>${user.user.name}</h2>
                    <p>📧 ${user.user.email}</p>
                    <p>🆔 ${user.user.id}</p>
                </div>
            `;
            // await sleep(2000);
            localStorage.setItem('tg', user.user.name);
            let tgloc=localStorage.getItem('tg');
        }
    }
    
    if (userProductsGrid) {
        userProductsGrid.innerHTML = '<div class="loading">🔄 Загрузка ваших товаров...</div>';
        
        try {
            const products = await API.getUserProducts();
            userProductsGrid.innerHTML = '';
            
            if (products.length === 0) {
                userProductsGrid.innerHTML = `
                    <div class="empty-state" style="grid-column: 1 / -1;">
                        <h3>📭 У вас пока нет товаров</h3>
                        <p>Добавьте свой первый товар!</p>
                        <a href="/add-product.html" class="btn" style="margin-top: 15px;">➕ Добавить товар</a>
                    </div>
                `;
                return;
            }
            
            products.sort((a, b) => new Date(b.dateAdded) - new Date(a.dateAdded));
            
            products.forEach(product => {
                userProductsGrid.appendChild(Utils.createProductElement(product));
            });
        } catch (error) {
            userProductsGrid.innerHTML = '<div class="error-state">❌ Ошибка загрузки товаров</div>';
        }
    }
}




// marketplace/
// ├── server.js
// ├── package.json
// ├── data/
// │   ├── users.csv
// │   └── products.csv
// ├── public/
// │   ├── index.html
// │   ├── login.html
// │   ├── register.html
// │   ├── add-product.html
// │   ├── profile.html
// │   ├── style.css
// │   └── script.js
// └── utils/
//     └── csvHandler.js

