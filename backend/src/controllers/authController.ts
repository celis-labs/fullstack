import { Request, Response } from 'express';
import User from '../models/User';
import { generateToken } from '../utils/jwt';
export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { username, email, password, role } = req.body;
    const existingCheck = await User.exists(email, username);
    if (existingCheck.email) {
      res.status(400).json({ message: 'Пользователь с таким email уже существует' });
      return;
    }
    if (existingCheck.username) {
      res.status(400).json({ message: 'Пользователь с таким именем уже существует' });
      return;
    }
    const user = await User.create({
      username,
      email,
      password,
      role: role || 'student'
    });
    const token = generateToken({
      id: user.id.toString(),
      username: user.username,
      email: user.email,
      role: user.role
    });
    res.status(201).json({
      message: 'Регистрация успешна',
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role
      }
    });
  } catch (error: any) {
    console.error('Ошибка регистрации:', error);
    res.status(500).json({
      message: 'Ошибка регистрации',
      error: error.message
    });
  }
};
export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;
    const user = await User.findByEmailWithPassword(email);
    if (!user || !user.password) {
      res.status(401).json({ message: 'Неверный email или пароль' });
      return;
    }
    const isPasswordCorrect = await User.comparePassword(password, user.password);
    if (!isPasswordCorrect) {
      res.status(401).json({ message: 'Неверный email или пароль' });
      return;
    }
    const token = generateToken({
      id: user.id.toString(),
      username: user.username,
      email: user.email,
      role: user.role
    });
    res.status(200).json({
      message: 'Вход выполнен успешно',
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role
      }
    });
  } catch (error: any) {
    console.error('Ошибка входа:', error);
    res.status(500).json({
      message: 'Ошибка входа',
      error: error.message
    });
  }
};
export const getMe = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = parseInt((req as any).user.id);
    const user = await User.findById(userId);
    if (!user) {
      res.status(404).json({ message: 'Пользователь не найден' });
      return;
    }
    res.status(200).json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        createdAt: user.created_at
      }
    });
  } catch (error: any) {
    console.error('Ошибка получения профиля:', error);
    res.status(500).json({
      message: 'Ошибка получения профиля',
      error: error.message
    });
  }
};
