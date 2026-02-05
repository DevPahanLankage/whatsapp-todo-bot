import { db } from '../database';

export interface UserSession {
  id: string;
  user_id: string;
  state: string;
  previous_state: string | null;
  context: Record<string, any>;
  created_at: Date;
  updated_at: Date;
  expires_at: Date;
}

export class SessionModel {
  static async get(userId: string): Promise<UserSession | null> {
    const result = await db.query<UserSession>(
      'SELECT * FROM user_sessions WHERE user_id = $1 AND expires_at > CURRENT_TIMESTAMP',
      [userId]
    );
    return result.rows[0] || null;
  }

  static async create(
    userId: string,
    state: string,
    context: Record<string, any> = {}
  ): Promise<UserSession> {
    // Delete existing session
    await db.query('DELETE FROM user_sessions WHERE user_id = $1', [userId]);

    const result = await db.query<UserSession>(
      `INSERT INTO user_sessions (user_id, state, context)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [userId, state, JSON.stringify(context)]
    );
    return result.rows[0];
  }

  static async update(
    userId: string,
    data: {
      state?: string;
      context?: Record<string, any>;
      previous_state?: string;
    }
  ): Promise<UserSession | null> {
    const fields: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    if (data.state !== undefined) {
      // Store current state as previous
      const current = await SessionModel.get(userId);
      if (current && !data.previous_state) {
        data.previous_state = current.state;
      }
    }

    if (data.state !== undefined) {
      fields.push(`state = $${++paramCount}`);
      values.push(data.state);
    }

    if (data.previous_state !== undefined) {
      fields.push(`previous_state = $${++paramCount}`);
      values.push(data.previous_state);
    }

    if (data.context !== undefined) {
      fields.push(`context = $${++paramCount}`);
      values.push(JSON.stringify(data.context));
    }

    if (fields.length === 0) {
      return await SessionModel.get(userId);
    }

    // Extend expiration
    fields.push(`expires_at = CURRENT_TIMESTAMP + INTERVAL '30 minutes'`);

    const result = await db.query<UserSession>(
      `UPDATE user_sessions 
       SET ${fields.join(', ')}
       WHERE user_id = $1
       RETURNING *`,
      [userId, ...values]
    );

    return result.rows[0] || null;
  }

  static async setState(userId: string, state: string): Promise<void> {
    await SessionModel.update(userId, { state });
  }

  static async setContext(
    userId: string,
    context: Record<string, any>
  ): Promise<void> {
    await SessionModel.update(userId, { context });
  }

  static async delete(userId: string): Promise<void> {
    await db.query('DELETE FROM user_sessions WHERE user_id = $1', [userId]);
  }

  static async cleanupExpired(): Promise<number> {
    const result = await db.query(
      'DELETE FROM user_sessions WHERE expires_at < CURRENT_TIMESTAMP RETURNING id'
    );
    return result.rowCount || 0;
  }
}
