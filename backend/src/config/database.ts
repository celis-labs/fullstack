import { Pool } from 'pg';
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'polls',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});
const connectDB = async (): Promise<void> => {
  try {
    const client = await pool.connect();
    console.log('✅ PostgreSQL подключена успешно');
    console.log(`📊 База данных: ${process.env.DB_NAME || 'polls'}`);
    client.release();
  } catch (error) {
    console.error('❌ Ошибка подключения к PostgreSQL:', error);
    process.exit(1);
  }
};
pool.on('error', (err) => {
  console.error('Неожиданная ошибка PostgreSQL пула:', err);
});
export { pool, connectDB };
export default pool;
