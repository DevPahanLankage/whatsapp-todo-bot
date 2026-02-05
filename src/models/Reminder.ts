import { db } from '../database';
import { logger } from '../utils/logger';

export type ReminderStatus = 'pending' | 'sent' | 'failed' | 'cancelled' | 'snoozed';

export interface Reminder {
  id: string;
  user_id: string;
  task_text: string;
  original_message: string;
  parsed_data: Record<string, any>;
  reminder_time: Date;
  timezone: string;
  status: ReminderStatus;
  retry_count: number;
  max_retries: number;
  created_at: Date;
  updated_at: Date;
  sent_at: Date | null;
  metadata: Record<string, any>;
  deleted_at: Date | null;
}

export class ReminderModel {
  static async create(data: {
    user_id: string;
    task_text: string;
    original_message: string;
    reminder_time: Date;
    timezone: string;
    parsed_data?: Record<string, any>;
    metadata?: Record<string, any>;
  }): Promise<Reminder> {
    const result = await db.query<Reminder>(
      `INSERT INTO reminders 
       (user_id, task_text, original_message, reminder_time, timezone, parsed_data, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        data.user_id,
        data.task_text,
        data.original_message,
        data.reminder_time,
        data.timezone,
        JSON.stringify(data.parsed_data || {}),
        JSON.stringify(data.metadata || {}),
      ]
    );
    return result.rows[0];
  }

  static async findById(id: string): Promise<Reminder | null> {
    const result = await db.query<Reminder>(
      'SELECT * FROM reminders WHERE id = $1 AND deleted_at IS NULL',
      [id]
    );
    return result.rows[0] || null;
  }

  static async findByUser(
    userId: string,
    status?: ReminderStatus
  ): Promise<Reminder[]> {
    let query = 'SELECT * FROM reminders WHERE user_id = $1 AND deleted_at IS NULL';
    const params: any[] = [userId];

    if (status) {
      query += ' AND status = $2';
      params.push(status);
    }

    query += ' ORDER BY reminder_time ASC';

    const result = await db.query<Reminder>(query, params);
    return result.rows;
  }

  static async getPendingReminders(limit?: number): Promise<Reminder[]> {
    const query = `
      SELECT r.* FROM reminders r
      JOIN users u ON r.user_id = u.id
      WHERE r.status = 'pending'
        AND r.reminder_time <= CURRENT_TIMESTAMP
        AND r.deleted_at IS NULL
        AND u.is_active = true
        AND u.deleted_at IS NULL
      ORDER BY r.reminder_time ASC
      ${limit ? `LIMIT ${limit}` : ''}
    `;
    const result = await db.query<Reminder>(query);
    return result.rows;
  }

  static async getUpcomingReminders(
    userId: string,
    limit: number = 10
  ): Promise<Reminder[]> {
    const result = await db.query<Reminder>(
      `SELECT * FROM reminders 
       WHERE user_id = $1 
         AND status = 'pending'
         AND deleted_at IS NULL
       ORDER BY reminder_time ASC
       LIMIT $2`,
      [userId, limit]
    );
    return result.rows;
  }

  static async update(
    id: string,
    data: Partial<Omit<Reminder, 'id' | 'user_id' | 'created_at'>>
  ): Promise<Reminder | null> {
    const fields = Object.keys(data);
    const values = Object.values(data);

    if (fields.length === 0) {
      return await ReminderModel.findById(id);
    }

    // Handle JSONB fields
    const processedFields = fields.map((field) => {
      if (field === 'parsed_data' || field === 'metadata') {
        const index = fields.indexOf(field);
        values[index] = JSON.stringify(values[index]);
      }
      return field;
    });

    const setClause = processedFields
      .map((field, index) => `${field} = $${index + 2}`)
      .join(', ');

    const result = await db.query<Reminder>(
      `UPDATE reminders SET ${setClause} WHERE id = $1 AND deleted_at IS NULL RETURNING *`,
      [id, ...values]
    );

    return result.rows[0] || null;
  }

  static async markAsSent(id: string): Promise<void> {
    await db.query(
      `UPDATE reminders 
       SET status = 'sent', sent_at = CURRENT_TIMESTAMP 
       WHERE id = $1`,
      [id]
    );
  }

  static async markAsFailed(id: string, incrementRetry: boolean = true): Promise<void> {
    if (incrementRetry) {
      await db.query(
        `UPDATE reminders 
         SET status = 'failed', retry_count = retry_count + 1 
         WHERE id = $1`,
        [id]
      );
    } else {
      await db.query(
        `UPDATE reminders SET status = 'failed' WHERE id = $1`,
        [id]
      );
    }
  }

  static async cancel(id: string): Promise<void> {
    await db.query(
      `UPDATE reminders SET status = 'cancelled' WHERE id = $1`,
      [id]
    );
  }

  static async softDelete(id: string): Promise<void> {
    await db.query(
      `UPDATE reminders 
       SET deleted_at = CURRENT_TIMESTAMP, status = 'cancelled' 
       WHERE id = $1`,
      [id]
    );
    logger.info(`Reminder ${id} soft deleted`);
  }

  static async deleteOldReminders(daysOld: number = 90): Promise<number> {
    const result = await db.query(
      `UPDATE reminders 
       SET deleted_at = CURRENT_TIMESTAMP 
       WHERE status IN ('sent', 'cancelled', 'failed')
         AND created_at < CURRENT_TIMESTAMP - INTERVAL '${daysOld} days'
         AND deleted_at IS NULL
       RETURNING id`
    );
    
    const count = result.rowCount || 0;
    logger.info(`Deleted ${count} old reminders`);
    return count;
  }

  static async getCountByStatus(userId: string): Promise<Record<string, number>> {
    const result = await db.query(
      `SELECT status, COUNT(*) as count 
       FROM reminders 
       WHERE user_id = $1 AND deleted_at IS NULL 
       GROUP BY status`,
      [userId]
    );

    return result.rows.reduce((acc, row) => {
      acc[row.status] = parseInt(row.count);
      return acc;
    }, {} as Record<string, number>);
  }
}
