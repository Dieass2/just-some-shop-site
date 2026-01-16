const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { readCSV, writeCSV, appendCSV } = require('./csvHandler');

const app = express();
const PORT = process.env.PORT || 8767;

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
// Обслуживание статических файлов из папки public
app.use(express.static('.'));
app.use('/uploads', express.static(path.join(__dirname, '.', 'uploads')));


// Настройка сессий
app.use(session({
    secret: 'marketplace-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 24 * 60 * 60 * 1000 } // 24 часа
}));



// Настройка multer для загрузки файлов
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadDir = path.join(__dirname, 'public', 'uploads');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        // Сохраняем оригинальное имя файла с timestamp
        const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname);
        cb(null, uniqueName);
    }
});

const upload = multer({ 
    storage: storage,
    fileFilter: function (req, file, cb) {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Только изображения разрешены!'), false);
        }
    },
    limits: {
        fileSize: 5 * 1024 * 1024
    }
});

// Инициализация CSV файлов
const initializeCSVFiles = async () => {
    try {
        // Для users.csv
        if (!fs.existsSync('data/users.csv')) {
            const usersHeaders = ['id', 'name', 'email', 'password', 'registrationDate'];
            await writeCSV('data/users.csv', [], usersHeaders);
            console.log('Created users.csv');
        } else {
            // Проверяем структуру существующего файла
            const users = await readCSV('data/users.csv');
            console.log(`Users file contains ${users.length} records`);
        }
        
        // Для products.csv
        if (!fs.existsSync('data/products.csv')) {
            const productsHeaders = ['id', 'name', 'description', 'price', 'image', 'sellerId', 'sellerName', 'category', 'dateAdded'];
            await writeCSV('data/products.csv', [], productsHeaders);
            console.log('Created products.csv');
        } else {
            // Проверяем структуру существующего файла
            const products = await readCSV('data/products.csv');
            console.log(`Products file contains ${products.length} records`);
        }
    } catch (error) {
        console.error('Error initializing CSV files:', error);
    }
};

// Функция для восстановления структуры CSV файлов
const repairCSVFiles = async () => {
    try {
        console.log('Checking CSV file structure...');
        
        // Проверяем products.csv
        if (fs.existsSync('data/products.csv')) {
            const content = fs.readFileSync('data/products.csv', 'utf8');
            const lines = content.split('\n').filter(line => line.trim() !== '');
            
            // Если файл не пустой, но нет заголовков, добавляем их
            if (lines.length > 0 && !lines[0].includes('"id"')) {
                console.log('Adding headers to products.csv...');
                const headers = ['id', 'name', 'description', 'price', 'image', 'sellerId', 'sellerName', 'category', 'dateAdded'];
                const products = await readCSV('data/products.csv');
                await writeCSV('data/products.csv', products, headers);
            }
        }
        
        // Проверяем users.csv
        if (fs.existsSync('data/users.csv')) {
            const content = fs.readFileSync('data/users.csv', 'utf8');
            const lines = content.split('\n').filter(line => line.trim() !== '');
            
            // Если файл не пустой, но нет заголовков, добавляем их
            if (lines.length > 0 && !lines[0].includes('"id"')) {
                console.log('Adding headers to users.csv...');
                const headers = ['id', 'name', 'email', 'password', 'registrationDate'];
                const users = await readCSV('data/users.csv');
                await writeCSV('data/users.csv', users, headers);
            }
        }
        
        console.log('CSV file structure check completed');
    } catch (error) {
        console.error('Error repairing CSV files:', error);
    }
};


// Middleware для проверки аутентификации
const requireAuth = (req, res, next) => {
    if (req.session.user) {
        next();
    } else {
        res.status(401).json({ error: 'Требуется авторизация' });
    }
};



app.get('/api/products/search', async (req, res) => {
    try {
        const query = req.query.q?.toLowerCase();
        if (!query) return res.json([]);

        const products = await readCSV('data/products.csv');
        
        // readCSV уже вернул объекты, просто фильтруем их
        const filteredProducts = products.filter(product => 
            product.name?.toLowerCase().includes(query) || 
            product.description?.toLowerCase().includes(query) ||
            product.category?.toLowerCase().includes(query) ||
            product.sellerName?.toLowerCase().includes(query)
        );
        
        res.json(filteredProducts);
    } catch (error) {
        console.error('Error searching products:', error);
        res.status(500).json({ error: 'Search failed' });
    }
});



// API: Регистрация
app.post('/api/register', async (req, res) => {
    try {
        const { name, email, password } = req.body;
        
        if (!name || !email || !password) {
            return res.status(400).json({ error: 'Все поля обязательны для заполнения' });
        }

        console.log(`Registration attempt for: ${email}`);
        
        // Проверяем, существует ли пользователь
        const users = await readCSV('data/users.csv', ['id', 'name', 'email', 'password', 'registrationDate']);
        const userExists = users.some(user => user.email === email);
        
        if (userExists) {
            return res.status(400).json({ error: 'Пользователь с таким email уже существует' });
        }
        
        // Хешируем пароль
        const hashedPassword = await bcrypt.hash(password, 10);
        
        // Создаем нового пользователя
        const newUser = {
            id: Date.now().toString(),
            name: name,
            email: email,
            password: hashedPassword,
            registrationDate: new Date().toISOString()
        };
        
        await appendCSV('data/users.csv', newUser, ['id', 'name', 'email', 'password', 'registrationDate']);
        
        // Создаем сессию
        req.session.user = {
            id: newUser.id,
            name: newUser.name,
            email: newUser.email
        };

        console.log(`User registered successfully: ${email}`);
        
        res.json({ 
            message: 'Регистрация прошла успешно', 
            user: req.session.user 
        });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ error: 'Ошибка регистрации' });
    }
});

// API: Вход
app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        if (!email || !password) {
            return res.status(400).json({ error: 'Email и пароль обязательны' });
        }

        console.log(`Login attempt for: ${email}`);
        
        // Ищем пользователя
        const users = await readCSV('data/users.csv', ['id', 'name', 'email', 'password', 'registrationDate']);
        const user = users.find(user => user.email === email);
        
        if (!user) {
            return res.status(400).json({ error: 'Неверный email или пароль' });
        }
        
        // Проверяем пароль
        const passwordMatch = await bcrypt.compare(password, user.password);
        
        if (!passwordMatch) {
            return res.status(400).json({ error: 'Неверный email или пароль' });
        }
        
        // Создаем сессию
        req.session.user = {
            id: user.id,
            name: user.name,
            email: user.email
        };

        console.log(`User logged in successfully: ${email}`);
        
        res.json({ 
            message: 'Вход выполнен успешно', 
            user: req.session.user 
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Ошибка входа' });
    }
});

// API: Выход
app.post('/api/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.error('Logout error:', err);
            return res.status(500).json({ error: 'Ошибка выхода' });
        }
        res.json({ message: 'Выход выполнен успешно' });
    });
});




// API: Добавление товара
app.post('/api/products', requireAuth, upload.single('image'), async (req, res) => {
    try {
        const { name, description, price, category } = req.body;
        
        console.log('Adding product with data:', { name, description, price, category });
        console.log('Uploaded file:', req.file);
        
        if (!name || !description || !price || !category) {
            return res.status(400).json({ error: 'Все поля обязательны для заполнения' });
        }

        let imagePath = '/uploads/placeholder-product.jpg';
if (req.file) {
    imagePath = '/uploads/' + req.file.filename;
    console.log('Image saved to:', imagePath);
}
        
        const newProduct = [
            Date.now().toString(),
            name,
            description,
            parseFloat(price),
            imagePath,
            req.session.user.id,
            req.session.user.name,
            category,
            new Date().toISOString()
        ];
        
        console.log('New product data:', newProduct);
        
        await appendCSV('data/products.csv', newProduct);

        // Проверяем что запись прошла успешно
        const allProducts = await readCSV('data/products.csv');
        console.log(`Total products in database: ${allProducts.length - 1}`);
        
        res.json({ 
            message: 'Товар успешно добавлен',
            product: {
                id: newProduct[0],
                name: newProduct[1],
                description: newProduct[2],
                price: newProduct[3],
                image: newProduct[4],
                sellerId: newProduct[5],
                sellerName: newProduct[6],
                category: newProduct[7],
                dateAdded: newProduct[8]
            }
        });
    } catch (error) {
        console.error('Error adding product:', error);
        res.status(500).json({ error: 'Ошибка добавления товара: ' + error.message });
    }
});

const fixCSVStructure = async () => {
    try {
        const products = await readCSV('data/products.csv');
        
        // Если файл пустой или содержит только данные без заголовков
        if (products.length > 0 && products[0][0] !== 'id') {
            const headers = ['id', 'name', 'description', 'price', 'image', 'sellerId', 'sellerName', 'category', 'dateAdded'];
            await writeCSV('data/products.csv', [headers, ...products]);
            console.log('Fixed products.csv structure');
        }
    } catch (error) {
        console.error('Error fixing CSV structure:', error);
    }
};


const fixUsersCSV = async () => {
    try {
        if (!fs.existsSync('data/users.csv')) {
            return;
        }

        const fileContent = fs.readFileSync('data/users.csv', 'utf8');
        const lines = fileContent.split('\n').filter(line => line.trim() !== '');
        
        if (lines.length === 0) {
            return;
        }

        // Проверяем первую строку на наличие заголовков
        const firstLine = lines[0].toLowerCase();
        const hasHeaders = firstLine.includes('id') && firstLine.includes('email') && firstLine.includes('name');
        
        if (!hasHeaders) {
            console.log('Fixing users.csv structure...');
            
            const users = [];
            const headers = ['id', 'name', 'email', 'password', 'registrationDate'];
            
            // Парсим существующие данные
            for (let i = 0; i < lines.length; i++) {
                const fields = parseCSVLine(lines[i]);
                if (fields.length >= 4) { // Минимум id, name, email, password
                    const user = {
                        id: fields[0] || Date.now().toString(),
                        name: fields[1] || 'User',
                        email: fields[2] || '',
                        password: fields[3] || '',
                        registrationDate: fields[4] || new Date().toISOString()
                    };
                    users.push(user);
                }
            }
            
            // Перезаписываем файл с правильной структурой
            await writeCSV('data/users.csv', users, headers);
            console.log('Users.csv structure fixed');
        }
    } catch (error) {
        console.error('Error fixing users.csv:', error);
    }
};

// Вспомогательная функция для парсинга CSV строки
const parseCSVLine = (line) => {
    const fields = [];
    let currentField = '';
    let inQuotes = false;
    
    for (let j = 0; j < line.length; j++) {
        const char = line[j];
        
        if (char === '"') {
            inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
            fields.push(cleanField(currentField));
            currentField = '';
        } else {
            currentField += char;
        }
    }
    
    fields.push(cleanField(currentField));
    return fields;
};

const cleanField = (field) => {
    return field.trim().replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1');
};

//

app.get('/api/products', async (req, res) => {
    try {
        const products = await readCSV('data/products.csv');
        // readCSV уже возвращает массив объектов, просто отправляем его клиенту
        res.json(products);
    } catch (error) {
        console.error('Error reading products:', error);
        res.status(500).json({ error: 'Failed to load products: ' + error.message });
    }
});



app.get('/api/my-products', requireAuth, async (req, res) => {
    try {
        const products = await readCSV('data/products.csv');
        
        // Фильтруем готовые объекты по ID продавца
        const userProducts = products.filter(product => 
            product.sellerId === req.session.user.id
        );

        res.json(userProducts);
    } catch (error) {
        console.error('Error getting user products:', error);
        res.status(500).json({ error: 'Ошибка загрузки товаров' });
    }
});



// API: Получение информации о текущем пользователе
app.get('/api/user', (req, res) => {
    if (req.session.user) {
        res.json({ user: req.session.user });
    } else {
        res.json({ user: null });
    }
});

// Serve HTML pages
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});




app.get('/add-product.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'add-product.html'));
});

app.get('/profile.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'profile.html'));
});


// Serve placeholder image
app.get('/placeholder-product.jpg', (req, res) => {
    const svg = `
        <svg width="300" height="200" xmlns="http://www.w3.org/2000/svg">
            <rect width="100%" height="100%" fill="#f8f9fa"/>
            <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" 
                  font-family="Arial" font-size="16" fill="#6c757d">Изображение товара</text>
        </svg>
    `;
    res.set('Content-Type', 'image/svg+xml');
    res.send(svg);
});

// В server.js добавьте
app.get('/uploads/placeholder-product.jpg', (req, res) => {
    const svg = `
        <svg width="300" height="200" xmlns="http://www.w3.org/2000/svg">
            <rect width="100%" height="100%" fill="#f8f9fa"/>
            <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" 
                  font-family="Arial" font-size="16" fill="#6c757d">Изображение товара</text>
        </svg>
    `;
    res.set('Content-Type', 'image/svg+xml');
    res.send(svg);
});

// Error handling for file upload
app.use((error, req, res, next) => {
    if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({ error: 'Файл слишком большой. Максимальный размер: 5MB' });
        }
    }
    res.status(500).json({ error: error.message });
});


const TelegramBot = require('node-telegram-bot-api');
require('dotenv').config();

const TOKEN = process.env.tg 
const CHAT_ID = process.env.chatid; 
const bot = new TelegramBot(TOKEN, { polling: true });
bot.on('message', (msg) => {
    console.log(`Получено сообщение: ${msg.text}`);
});

// Маршрут для отправки сообщений из веб-интерфейса
app.post('/send-message', async (req, res) => {
    const { message, tgsend } = req.body;
    let msg=(`"Сообщение от ${tgsend}: ${message}`)
    try {
      await bot.sendMessage(CHAT_ID, msg);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
});




// Запуск сервера
app.listen(PORT, async () => {
    await initializeCSVFiles();
    console.log(`✅ Сервер запущен на порту ${PORT}`);
    await repairCSVFiles();
    // await fixCSVStructure();
    // await fixUsersCSV();
});