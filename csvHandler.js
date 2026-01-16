const fs = require('fs');
const path = require('path');

const readCSV = (filePath) => {
    return new Promise((resolve, reject) => {
        try {
            if (!fs.existsSync(filePath)) {
                resolve([]);
                return;
            }

            const fileContent = fs.readFileSync(filePath, 'utf8');
            const lines = fileContent.split('\n').filter(line => line.trim() !== '');
            
            if (lines.length === 0) {
                resolve([]);
                return;
            }

            const results = [];
            const headers = getHeaders(filePath);
            
            // Пропускаем строку заголовков если она есть
            let startLine = 0;
            if (hasHeaders(lines[0], filePath)) {
                startLine = 1;
                console.log('CSV has headers, skipping first line');
            }

            for (let i = startLine; i < lines.length; i++) {
                const line = lines[i];
                const fields = parseCSVLine(line);
                
                if (fields.length === headers.length) {
                    const item = {};
                    headers.forEach((header, index) => {
                        item[header] = fields[index];
                    });
                    results.push(item);
                    
                    // Логируем первые несколько записей для отладки
                    if (results.length <= 3) {
                        console.log(`Parsed ${filePath} record:`, item);
                    }
                } else {
                    console.warn(`Skipping line ${i + 1} in ${filePath}: expected ${headers.length} fields, got ${fields.length}`);
                }
            }

            console.log(`Read ${results.length} records from ${filePath}`);
            return resolve(results);
        } catch (error) {
            console.error('Error reading CSV:', error);
            reject(error);
        }
    });
};

// Функция для определения заголовков по типу файла
const getHeaders = (filePath) => {
    if (filePath.includes('products.csv')) {
        return ['id', 'name', 'description', 'price', 'image', 'sellerId', 'sellerName', 'category', 'dateAdded'];
    } else if (filePath.includes('users.csv')) {
        return ['id', 'name', 'email', 'password', 'registrationDate'];
    }
    return [];
};

// Функция для проверки наличия заголовков
const hasHeaders = (firstLine, filePath) => {
    const fields = parseCSVLine(firstLine);
    if (filePath.includes('products.csv')) {
        return fields[0] === 'id' || fields[0] === '"id"';
    } else if (filePath.includes('users.csv')) {
        return fields[0] === 'id' || fields[0] === '"id"';
    }
    return false;
};

// Правильный парсинг CSV строки с учетом кавычек
const parseCSVLine = (line) => {
    const fields = [];
    let currentField = '';
    let inQuotes = false;
    let quoteChar = null;
    
    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        
        if ((char === '"' || char === "'") && !inQuotes) {
            inQuotes = true;
            quoteChar = char;
        } else if (char === quoteChar && inQuotes) {
            // Проверяем, не экранированная ли это кавычка
            if (i + 1 < line.length && line[i + 1] === quoteChar) {
                currentField += char;
                i++; // Пропускаем следующую кавычку
            } else {
                inQuotes = false;
                quoteChar = null;
            }
        } else if (char === ',' && !inQuotes) {
            fields.push(currentField);
            currentField = '';
        } else {
            currentField += char;
        }
    }
    
    // Добавляем последнее поле
    fields.push(currentField);
    
    // Очищаем поля от окружающих кавычек и пробелов
    return fields.map(field => {
        let cleaned = field.trim();
        if ((cleaned.startsWith('"') && cleaned.endsWith('"')) || 
            (cleaned.startsWith("'") && cleaned.endsWith("'"))) {
            cleaned = cleaned.slice(1, -1);
        }
        // Убираем экранированные кавычки
        cleaned = cleaned.replace(/""/g, '"').replace(/''/g, "'");
        return cleaned;
    });
};

const appendCSV = (filePath, data) => {
    return new Promise((resolve, reject) => {
        try {
            const csvLine = Object.values(data).map(field => 
                `"${String(field).replace(/"/g, '""')}"`
            ).join(',') + '\n';
            
            const dir = path.dirname(filePath);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            
            fs.appendFileSync(filePath, csvLine);
            console.log(`Appended record to ${filePath}`);
            resolve();
        } catch (error) {
            reject(error);
        }
    });
};

const writeCSV = (filePath, data, headers = null) => {
    return new Promise((resolve, reject) => {
        try {
            let csvContent = '';
            
            if (headers) {
                csvContent += headers.map(field => `"${field}"`).join(',') + '\n';
            }
            
            if (Array.isArray(data) && data.length > 0) {
                data.forEach(item => {
                    const values = headers ? 
                        headers.map(header => `"${String(item[header] || '').replace(/"/g, '""')}"`) :
                        Object.values(item).map(field => `"${String(field).replace(/"/g, '""')}"`);
                    csvContent += values.join(',') + '\n';
                });
            }
            
            const dir = path.dirname(filePath);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            
            fs.writeFileSync(filePath, csvContent);
            console.log(`Written ${data.length} records to ${filePath}`);
            resolve();
        } catch (error) {
            reject(error);
        }
    });
};

module.exports = {
    readCSV,
    writeCSV,
    appendCSV,
    parseCSVLine // экспортируем для тестирования
};