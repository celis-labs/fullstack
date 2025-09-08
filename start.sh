#!/bin/bash

echo "🚀 Запуск системы опросов и голосований..."
echo ""

# Проверка MongoDB
echo "📊 Проверка MongoDB..."
if ! pgrep -x "mongod" > /dev/null; then
    echo "⚠️  MongoDB не запущен. Запуск MongoDB..."
    brew services start mongodb-community 2>/dev/null || echo "Используйте: brew services start mongodb-community"
    sleep 2
fi

# Установка зависимостей если нужно
if [ ! -d "backend/node_modules" ] || [ ! -d "frontend/node_modules" ]; then
    echo "📦 Установка зависимостей..."
    npm run install:all
fi

echo ""
echo "✅ Запуск серверов..."
echo "   Backend: http://localhost:5000"
echo "   Frontend: http://localhost:3000"
echo ""
echo "Нажмите Ctrl+C для остановки"
echo ""

# Запуск обоих серверов
npm run dev
