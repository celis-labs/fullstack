import jwt, { SignOptions } from 'jsonwebtoken';
interface TokenPayload {
  id: string;
  username: string;
  email: string;
  role: string;
}
interface UserForToken {
  id: number | string;
  username: string;
  email: string;
  role: string;
}
export const generateToken = (user: UserForToken): string => {
  const payload: TokenPayload = {
    id: user.id.toString(),
    username: user.username,
    email: user.email,
    role: user.role
  };
  const secret = process.env.JWT_SECRET || 'default_secret_key';
  const expiresIn: string = (process.env.JWT_EXPIRES_IN || process.env.JWT_EXPIRE || '7d') as string;
  return jwt.sign(payload, secret, { expiresIn } as SignOptions);
};
export const verifyToken = (token: string): TokenPayload => {
  const secret = process.env.JWT_SECRET || 'default_secret_key';
  return jwt.verify(token, secret) as TokenPayload;
};
