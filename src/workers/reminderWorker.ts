import { Worker, Job } from 'bullmq';
import IORedis from 'ioredis';
import { config } from '../config';
import { logger } from '../utils/logger';
import { ReminderModel } from '../models/Reminder';
import { UserModel } from '../models/User';
import { whatsappService } from '../services/whatsapp.service';

// Initialize Redis connection
const connection = new IORedis(config.redis.url, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
});

interface ReminderJob {
  reminderId: string;
  userId: string;
  taskText: string;
  reminderTime: Date;
}

/**
 * Worker to process reminder jobs
 */
const worker = new Worker<ReminderJob>(
  'reminders',
  async (job: Job<ReminderJob>) => {
    const { reminderId, userId, taskText } = job.data;

    logger.info('Processing reminder job', {
      jobId: job.id,
      reminderId,
      userId,
    });

    try {
      // Get reminder and user from database
      const [reminder, user] = await Promise.all([
        ReminderModel.findById(reminderId),
        UserModel.findById(userId),
      ]);

      // Validate reminder still exists and is pending
      if (!reminder) {
        logger.warn('Reminder not found', { reminderId });
        return { success: false, reason: 'Reminder not found' };
      }

      if (reminder.status !== 'pending') {
        logger.warn('Reminder already processed', {
          reminderId,
          status: reminder.status,
        });
        return { success: false, reason: `Already ${reminder.status}` };
      }

      // Validate user exists and is active
      if (!user || !user.is_active) {
        logger.warn('User not found or inactive', { userId });
        await ReminderModel.markAsFailed(reminderId, false);
        return { success: false, reason: 'User inactive' };
      }

      // Send reminder via WhatsApp
      const message = `🔔 *Reminder*\n\n${taskText}\n\n_Reminder set for ${new Date(reminder.reminder_time).toLocaleString()}_`;

      await whatsappService.sendTextMessage(user.phone_number, message);

      // Mark as sent
      await ReminderModel.markAsSent(reminderId);

      logger.info('Reminder sent successfully', {
        reminderId,
        userId,
        phoneNumber: user.phone_number,
      });

      return {
        success: true,
        sentAt: new Date(),
        phoneNumber: user.phone_number,
      };
    } catch (error: any) {
      logger.error('Failed to send reminder', {
        error: error.message,
        reminderId,
        userId,
        attemptsMade: job.attemptsMade,
      });

      // Mark as failed if max retries exceeded
      if (job.attemptsMade >= (config.worker.maxRetryAttempts - 1)) {
        await ReminderModel.markAsFailed(reminderId, true);
        logger.error('Reminder failed after max retries', { reminderId });
      } else {
        await ReminderModel.markAsFailed(reminderId, true);
      }

      throw error; // Re-throw to trigger BullMQ retry
    }
  },
  {
    connection,
    concurrency: config.worker.concurrency,
    removeOnComplete: { count: 1000 },
    removeOnFail: { count: 5000 },
  }
);

// Event handlers
worker.on('completed', (job) => {
  logger.info('Job completed', {
    jobId: job.id,
    reminderId: job.data.reminderId,
  });
});

worker.on('failed', (job, err) => {
  logger.error('Job failed', {
    jobId: job?.id,
    reminderId: job?.data.reminderId,
    error: err.message,
    attemptsMade: job?.attemptsMade,
  });
});

worker.on('error', (err) => {
  logger.error('Worker error:', err);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, closing worker...');
  await worker.close();
  await connection.quit();
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, closing worker...');
  await worker.close();
  await connection.quit();
  process.exit(0);
});

logger.info('Reminder worker started', {
  concurrency: config.worker.concurrency,
  maxRetries: config.worker.maxRetryAttempts,
});

export default worker;
