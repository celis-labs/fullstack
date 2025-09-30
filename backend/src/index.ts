import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectDB } from './config/database';
import authRoutes from './routes/authRoutes';
import pollRoutes from './routes/pollRoutes';
dotenv.config();
const app: Application = express();
connectDB();
app.use(cors({
  origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-session-id', 'X-Session-Id'],
  exposedHeaders: ['x-session-id', 'X-Session-Id']
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/api/auth', authRoutes);
app.use('/api/polls', pollRoutes);
app.get('/', (req: Request, res: Response) => {
  res.json({
    message: 'API системы опросов и голосований',
    version: '1.0.0',
    endpoints: {
      auth: '/api/auth',
      polls: '/api/polls'
    }
  });
});
app.use((req: Request, res: Response) => {
  res.status(404).json({ message: 'Маршрут не найден' });
});
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Сервер запущен на порту ${PORT}`);
  console.log(`📡 API доступен по адресу http://localhost:${PORT}`);
});
export default app;
