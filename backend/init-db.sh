#!/bin/bash

# Скрипт для инициализации PostgreSQL базы данных

# Цвета для вывода
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${YELLOW}🔧 Инициализация базы данных PostgreSQL...${NC}"

# Проверка установки PostgreSQL
if ! command -v psql &> /dev/null; then
    echo -e "${RED}❌ PostgreSQL не установлен!${NC}"
    echo "Установите PostgreSQL:"
    echo "  macOS: brew install postgresql"
    echo "  Ubuntu: sudo apt-get install postgresql"
    exit 1
fi

# Проверка запущен ли PostgreSQL
if ! pg_isready &> /dev/null; then
    echo -e "${RED}❌ PostgreSQL не запущен!${NC}"
    echo "Запустите PostgreSQL:"
    echo "  macOS: brew services start postgresql"
    echo "  Ubuntu: sudo systemctl start postgresql"
    exit 1
fi

# Параметры подключения из .env или значения по умолчанию
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-polling_system}"
DB_USER="${DB_USER:-postgres}"

echo -e "${YELLOW}📊 Параметры подключения:${NC}"
echo "  Host: $DB_HOST"
echo "  Port: $DB_PORT"
echo "  Database: $DB_NAME"
echo "  User: $DB_USER"
echo ""

# Проверка существования базы данных
if psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -lqt | cut -d \| -f 1 | grep -qw "$DB_NAME"; then
    echo -e "${YELLOW}⚠️  База данных '$DB_NAME' уже существует${NC}"
    read -p "Пересоздать базу? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        echo -e "${YELLOW}🗑️  Удаление существующей базы...${NC}"
        psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d postgres -c "DROP DATABASE IF EXISTS $DB_NAME;"
    else
        echo -e "${YELLOW}⏭️  Пропуск создания базы данных${NC}"
        read -p "Выполнить только миграции схемы? (y/N): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            echo -e "${GREEN}✅ Выход без изменений${NC}"
            exit 0
        fi
    fi
fi

# Создание базы данных
if ! psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -lqt | cut -d \| -f 1 | grep -qw "$DB_NAME"; then
    echo -e "${YELLOW}📦 Создание базы данных '$DB_NAME'...${NC}"
    psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d postgres -c "CREATE DATABASE $DB_NAME;"
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ База данных создана${NC}"
    else
        echo -e "${RED}❌ Ошибка при создании базы данных${NC}"
        exit 1
    fi
fi

# Применение схемы
echo -e "${YELLOW}📋 Применение схемы из schema.sql...${NC}"
psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -f "./database/schema.sql"

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ Схема применена успешно${NC}"
else
    echo -e "${RED}❌ Ошибка при применении схемы${NC}"
    exit 1
fi

# Проверка созданных таблиц
echo -e "${YELLOW}🔍 Проверка созданных таблиц...${NC}"
TABLES=$(psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -t -c "SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename;")

if [ -z "$TABLES" ]; then
    echo -e "${RED}❌ Таблицы не найдены!${NC}"
    exit 1
fi

echo -e "${GREEN}📊 Найденные таблицы:${NC}"
echo "$TABLES" | while read -r table; do
    if [ ! -z "$table" ]; then
        echo "  ✓ $table"
    fi
done

# Создание тестового пользователя (опционально)
echo ""
read -p "Создать тестового пользователя? (y/N): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo -e "${YELLOW}👤 Создание тестового пользователя...${NC}"
    # Хэш для пароля "test123"
    HASH='$2a$10$X5e.yZ1YqjQqM5EKvM4xqOZjYHSPXRx9.rz5J7x1Y9VqZQqM5EKvM'
    psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c \
        "INSERT INTO users (username, email, password_hash, role) VALUES ('admin', 'admin@test.com', '$HASH', 'admin') ON CONFLICT (email) DO NOTHING;"
    psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c \
        "INSERT INTO users (username, email, password_hash, role) VALUES ('student', 'student@test.com', '$HASH', 'student') ON CONFLICT (email) DO NOTHING;"
    echo -e "${GREEN}✅ Тестовые пользователи созданы:${NC}"
    echo "  📧 admin@test.com / test123 (роль: admin)"
    echo "  📧 student@test.com / test123 (роль: student)"
fi

echo ""
echo -e "${GREEN}🎉 Инициализация завершена успешно!${NC}"
echo -e "${YELLOW}📝 Следующие шаги:${NC}"
echo "  1. Проверьте параметры подключения в backend/.env"
echo "  2. Установите зависимости: cd backend && npm install"
echo "  3. Запустите сервер: npm run dev"
