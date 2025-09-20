import bcrypt from 'bcryptjs';
import pool from '../config/database';
export interface IUser {
  id: number;
  username: string;
  email: string;
  password?: string;
  role: 'student' | 'admin';
  created_at: Date;
}
export class User {
  static async create(userData: {
    username: string;
    email: string;
    password: string;
    role?: 'student' | 'admin';
  }): Promise<IUser> {
    const { username, email, password, role = 'student' } = userData;
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    const query = `
      INSERT INTO users (username, email, password_hash, role)
      VALUES ($1, $2, $3, $4)
      RETURNING id, username, email, role, created_at
    `;
    const result = await pool.query(query, [username, email, hashedPassword, role]);
    return result.rows[0];
  }
  static async findByEmail(email: string): Promise<IUser | null> {
    const query = 'SELECT * FROM users WHERE email = $1';
    const result = await pool.query(query, [email]);
    return result.rows[0] || null;
  }
  static async findByEmailWithPassword(email: string): Promise<IUser | null> {
    const query = 'SELECT id, username, email, password_hash as password, role, created_at FROM users WHERE email = $1';
    const result = await pool.query(query, [email]);
    return result.rows[0] || null;
  }
  static async findById(id: number): Promise<IUser | null> {
    const query = 'SELECT id, username, email, role, created_at FROM users WHERE id = $1';
    const result = await pool.query(query, [id]);
    return result.rows[0] || null;
  }
  static async findByUsername(username: string): Promise<IUser | null> {
    const query = 'SELECT id, username, email, role, created_at FROM users WHERE username = $1';
    const result = await pool.query(query, [username]);
    return result.rows[0] || null;
  }
  static async exists(email: string, username: string): Promise<{ email: boolean; username: boolean }> {
    const query = `
      SELECT
        EXISTS(SELECT 1 FROM users WHERE email = $1) as email_exists,
        EXISTS(SELECT 1 FROM users WHERE username = $2) as username_exists
    `;
    const result = await pool.query(query, [email, username]);
    return {
      email: result.rows[0].email_exists,
      username: result.rows[0].username_exists,
    };
  }
  static async comparePassword(candidatePassword: string, hashedPassword: string): Promise<boolean> {
    return await bcrypt.compare(candidatePassword, hashedPassword);
  }
  static async update(id: number, updates: Partial<IUser>): Promise<IUser | null> {
    const fields: string[] = [];
    const values: any[] = [];
    let paramCount = 1;
    Object.entries(updates).forEach(([key, value]) => {
      if (key !== 'id' && key !== 'created_at' && value !== undefined) {
        fields.push(`${key} = $${paramCount}`);
        values.push(value);
        paramCount++;
      }
    });
    if (fields.length === 0) return null;
    values.push(id);
    const query = `
      UPDATE users
      SET ${fields.join(', ')}
      WHERE id = $${paramCount}
      RETURNING id, username, email, role, created_at
    `;
    const result = await pool.query(query, values);
    return result.rows[0] || null;
  }
  static async delete(id: number): Promise<boolean> {
    const query = 'DELETE FROM users WHERE id = $1';
    const result = await pool.query(query, [id]);
    return (result.rowCount ?? 0) > 0;
  }
}
export default User;
