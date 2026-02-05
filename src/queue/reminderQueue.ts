import { Queue, QueueScheduler } from 'bullmq';
import IORedis from 'ioredis';
import { config } from '../config';
import { logger } from '../utils/logger';
import { Reminder } from '../models/Reminder';

// Initialize Redis connection
const connection = new IORedis(config.redis.url, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
});

connection.on('error', (error) => {
  logger.error('Redis connection error:', error);
});

connection.on('connect', () => {
  logger.info('Redis connected successfully');
});

// Create reminder queue
export const reminderQueue = {
  queue: new Queue('reminders', { connection }),
  scheduler: new QueueScheduler('reminders', { connection }),

  /**
   * Schedule a reminder to be sent at specific time
   */
  async scheduleReminder(reminder: Reminder): Promise<void> {
    try {
      const delay = new Date(reminder.reminder_time).getTime() - Date.now();

      if (delay < 0) {
        logger.warn('Attempted to schedule reminder in the past', {
          reminderId: reminder.id,
          reminderTime: reminder.reminder_time,
        });
        return;
      }

      await this.queue.add(
        'send-reminder',
        {
          reminderId: reminder.id,
          userId: reminder.user_id,
          taskText: reminder.task_text,
          reminderTime: reminder.reminder_time,
        },
        {
          delay,
          jobId: reminder.id, // Use reminder ID as job ID for idempotency
          removeOnComplete: {
            age: 24 * 3600, // Keep for 24 hours
            count: 1000,
          },
          removeOnFail: {
            age: 7 * 24 * 3600, // Keep failures for 7 days
          },
          attempts: config.worker.maxRetryAttempts,
          backoff: {
            type: 'exponential',
            delay: 60000, // 1 minute base delay
          },
        }
      );

      logger.info('Reminder scheduled', {
        reminderId: reminder.id,
        delayMs: delay,
        scheduledFor: reminder.reminder_time,
      });
    } catch (error) {
      logger.error('Failed to schedule reminder:', error);
      throw error;
    }
  },

  /**
   * Cancel a scheduled reminder
   */
  async cancelReminder(reminderId: string): Promise<void> {
    try {
      const job = await this.queue.getJob(reminderId);
      if (job) {
        await job.remove();
        logger.info('Reminder cancelled', { reminderId });
      }
    } catch (error) {
      logger.error('Failed to cancel reminder:', error);
    }
  },

  /**
   * Reschedule an existing reminder
   */
  async rescheduleReminder(reminder: Reminder, newTime: Date): Promise<void> {
    await this.cancelReminder(reminder.id);
    
    const updatedReminder = { ...reminder, reminder_time: newTime };
    await this.scheduleReminder(updatedReminder);
    
    logger.info('Reminder rescheduled', {
      reminderId: reminder.id,
      oldTime: reminder.reminder_time,
      newTime,
    });
  },

  /**
   * Get queue statistics
   */
  async getStats(): Promise<any> {
    const [waiting, active, completed, failed, delayed] = await Promise.all([
      this.queue.getWaitingCount(),
      this.queue.getActiveCount(),
      this.queue.getCompletedCount(),
      this.queue.getFailedCount(),
      this.queue.getDelayedCount(),
    ]);

    return {
      waiting,
      active,
      completed,
      failed,
      delayed,
      total: waiting + active + delayed,
    };
  },

  /**
   * Close queue connections
   */
  async close(): Promise<void> {
    await this.queue.close();
    await this.scheduler.close();
    await connection.quit();
    logger.info('Reminder queue closed');
  },
};
