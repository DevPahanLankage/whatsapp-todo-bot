import { db } from '../database';
import { logger } from '../utils/logger';

export interface User {
  id: string;
  phone_number: string;
  name: string | null;
  timezone: string;
  language: string;
  created_at: Date;
  last_active: Date;
  preferences: Record<string, any>;
  is_active: boolean;
  setup_completed: boolean;
  updated_at: Date;
  deleted_at: Date | null;
}

export class UserModel {
  static async findByPhone(phoneNumber: string): Promise<User | null> {
    const result = await db.query<User>(
      'SELECT * FROM users WHERE phone_number = $1 AND deleted_at IS NULL',
      [phoneNumber]
    );
    return result.rows[0] || null;
  }

  static async findById(id: string): Promise<User | null> {
    const result = await db.query<User>(
      'SELECT * FROM users WHERE id = $1 AND deleted_at IS NULL',
      [id]
    );
    return result.rows[0] || null;
  }

  static async create(data: {
    phone_number: string;
    name?: string;
    timezone?: string;
  }): Promise<User> {
    const result = await db.query<User>(
      `INSERT INTO users (phone_number, name, timezone, setup_completed)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [data.phone_number, data.name || null, data.timezone || 'UTC', false]
    );
    return result.rows[0];
  }

  static async update(
    id: string,
    data: Partial<Omit<User, 'id' | 'created_at' | 'phone_number'>>
  ): Promise<User | null> {
    const fields = Object.keys(data);
    const values = Object.values(data);
    
    if (fields.length === 0) {
      return await UserModel.findById(id);
    }

    const setClause = fields
      .map((field, index) => `${field} = $${index + 2}`)
      .join(', ');

    const result = await db.query<User>(
      `UPDATE users SET ${setClause} WHERE id = $1 AND deleted_at IS NULL RETURNING *`,
      [id, ...values]
    );
    
    return result.rows[0] || null;
  }

  static async updateLastActive(id: string): Promise<void> {
    await db.query(
      'UPDATE users SET last_active = CURRENT_TIMESTAMP WHERE id = $1',
      [id]
    );
  }

  static async completeSetup(
    id: string,
    name: string,
    timezone: string
  ): Promise<User | null> {
    return await UserModel.update(id, {
      name,
      timezone,
      setup_completed: true,
    });
  }

  static async softDelete(id: string): Promise<void> {
    await db.query(
      'UPDATE users SET deleted_at = CURRENT_TIMESTAMP, is_active = false WHERE id = $1',
      [id]
    );
    logger.info(`User ${id} soft deleted`);
  }

  static async getStats(userId: string): Promise<any> {
    const result = await db.query(
      'SELECT * FROM user_stats WHERE user_id = $1',
      [userId]
    );
    return result.rows[0] || null;
  }
}
