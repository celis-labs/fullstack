import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../utils/jwt';
import User from '../models/User';
export interface AuthRequest extends Request {
  user?: {
    id: string;
    username: string;
    email: string;
    role: string;
  };
  body: any;
  params: any;
  query: any;
}
export const auth = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authHeader = req.header('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ message: 'Не авторизован. Токен отсутствует.' });
      return;
    }
    const token = authHeader.replace('Bearer ', '');
    const decoded = verifyToken(token);
    const user = await User.findById(parseInt(decoded.id));
    if (!user) {
      res.status(401).json({ message: 'Пользователь не найден.' });
      return;
    }
    req.user = {
      id: decoded.id,
      username: decoded.username,
      email: decoded.email,
      role: decoded.role
    };
    next();
  } catch (error: any) {
    console.error('Ошибка аутентификации:', error);
    if (error.name === 'TokenExpiredError') {
      res.status(401).json({ message: 'Токен истёк. Пожалуйста, войдите снова.' });
      return;
    }
    if (error.name === 'JsonWebTokenError') {
      res.status(401).json({ message: 'Неверный токен.' });
      return;
    }
    res.status(401).json({ message: 'Ошибка аутентификации.' });
  }
};
export const adminAuth = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    await auth(req, res, () => {});
    if (!req.user) {
      res.status(401).json({ message: 'Не авторизован.' });
      return;
    }
    if (req.user.role !== 'admin') {
      res.status(403).json({ message: 'Доступ запрещен. Требуются права администратора.' });
      return;
    }
    next();
  } catch (error) {
    res.status(500).json({ message: 'Ошибка проверки прав доступа.' });
  }
};
