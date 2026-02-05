import { User } from '../models/User';
import { UserModel } from '../models/User';
import { ReminderModel } from '../models/Reminder';
import { SessionModel } from '../models/Session';
import { whatsappService } from '../services/whatsapp.service';
import { nlpService } from '../services/nlp.service';
import { reminderQueue } from '../queue/reminderQueue';
import { logger } from '../utils/logger';
import { format } from 'date-fns';

type UserState = 
  | 'new'
  | 'setup_name'
  | 'setup_timezone'
  | 'active'
  | 'awaiting_confirmation'
  | 'list_reminders'
  | 'edit_reminder'
  | 'edit_reminder_field'
  | 'delete_reminder';

export class MessageProcessor {
  async process(
    user: User,
    messageText: string,
    interactiveResponse: string | null = null
  ): Promise<void> {
    try {
      // Get or create session
      let session = await SessionModel.get(user.id);
      if (!session) {
        const initialState = user.setup_completed ? 'active' : 'setup_name';
        session = await SessionModel.create(user.id, initialState);
      }

      const state = session.state as UserState;
      const lowerText = messageText.toLowerCase().trim();

      // Handle global commands
      if (lowerText === 'start' || lowerText === '/start') {
        await this.handleStart(user);
        return;
      }

      if (lowerText === 'help' || lowerText === '/help') {
        await this.handleHelp(user);
        return;
      }

      if (lowerText === 'list' || lowerText === '/list') {
        await this.handleListReminders(user);
        return;
      }

      if (lowerText.startsWith('edit ') || lowerText.startsWith('delete ')) {
        await this.handleReminderAction(user, lowerText);
        return;
      }

      // State-based processing
      switch (state) {
        case 'setup_name':
          await this.handleSetupName(user, messageText);
          break;

        case 'setup_timezone':
          await this.handleSetupTimezone(user, messageText);
          break;

        case 'active':
          await this.handleActiveMessage(user, messageText);
          break;

        case 'edit_reminder_field':
          await this.handleEditReminderField(user, session, messageText);
          break;

        default:
          await this.handleActiveMessage(user, messageText);
      }
    } catch (error) {
      logger.error('Message processing error:', error);
      await whatsappService.sendTextMessage(
        user.phone_number,
        'Sorry, something went wrong. Please try again.'
      );
    }
  }

  private async handleStart(user: User): Promise<void> {
    if (user.setup_completed) {
      await whatsappService.sendTextMessage(
        user.phone_number,
        `Welcome back, ${user.name}! 👋\n\nSend me a reminder like:\n• "call mom tomorrow at 5pm"\n• "meeting in 2 hours"\n• "dentist next Friday at 10am"\n\nType "list" to see your reminders or "help" for more commands.`
      );
    } else {
      await whatsappService.sendTextMessage(
        user.phone_number,
        `Welcome! 👋 I'm your personal reminder bot.\n\nI'll help you remember important tasks using natural language.\n\nLet's get started! What's your name?`
      );
      await SessionModel.setState(user.id, 'setup_name');
    }
  }

  private async handleSetupName(user: User, name: string): Promise<void> {
    await UserModel.update(user.id, { name });
    await whatsappService.sendTextMessage(
      user.phone_number,
      `Nice to meet you, ${name}! 😊\n\nWhat's your timezone? (e.g., America/New_York, Europe/London, Asia/Tokyo)\n\nNot sure? Type "UTC" for now.`
    );
    await SessionModel.setState(user.id, 'setup_timezone');
  }

  private async handleSetupTimezone(user: User, timezone: string): Promise<void> {
    // Basic timezone validation
    const validTimezones = ['UTC', 'America/', 'Europe/', 'Asia/', 'Pacific/', 'Africa/', 'Australia/'];
    const isValid = validTimezones.some(tz => timezone.includes(tz));

    if (!isValid && timezone.toLowerCase() !== 'utc') {
      await whatsappService.sendTextMessage(
        user.phone_number,
        `Hmm, that doesn't look like a valid timezone. Please use format like:\n• America/New_York\n• Europe/London\n• Asia/Tokyo\n\nOr just type "UTC"`
      );
      return;
    }

    await UserModel.completeSetup(user.id, user.name || 'User', timezone);
    await SessionModel.setState(user.id, 'active');

    await whatsappService.sendTextMessage(
      user.phone_number,
      `✅ All set, ${user.name}!\n\nYou can now send me reminders like:\n\n📝 "call Sarah around 9pm on Tuesday"\n📝 "team meeting tomorrow at 2pm"\n📝 "gym in 2 hours"\n\nI'll remind you at the right time!\n\nType "list" to see all reminders\nType "help" for more commands`
    );
  }

  private async handleActiveMessage(user: User, messageText: string): Promise<void> {
    // Try to parse as reminder
    const parsed = nlpService.parseReminder(messageText, user.timezone);

    if (!parsed || !parsed.taskText) {
      await whatsappService.sendTextMessage(
        user.phone_number,
        `I couldn't understand when you want to be reminded. 🤔\n\nTry something like:\n• "call mom tomorrow at 5pm"\n• "meeting in 2 hours"\n• "dentist next Friday at 10am"\n\nType "help" for more examples.`
      );
      return;
    }

    // Check if time is in the future
    if (parsed.reminderTime < new Date()) {
      await whatsappService.sendTextMessage(
        user.phone_number,
        `That time is in the past! ⏰\n\nPlease give me a future date/time.`
      );
      return;
    }

    // Create reminder
    const reminder = await ReminderModel.create({
      user_id: user.id,
      task_text: parsed.taskText,
      original_message: messageText,
      reminder_time: parsed.reminderTime,
      timezone: user.timezone,
      parsed_data: parsed.parsed,
      metadata: { confidence: parsed.confidence },
    });

    // Schedule the reminder
    await reminderQueue.scheduleReminder(reminder);

    // Confirm to user
    const formattedTime = nlpService.formatReminderTime(parsed.reminderTime, user.timezone);
    
    await whatsappService.sendTextMessage(
      user.phone_number,
      `✅ Got it! I'll remind you:\n\n📝 ${parsed.taskText}\n🕐 ${formattedTime}\n\nType "list" to see all your reminders.`
    );

    logger.info('Reminder created', {
      userId: user.id,
      reminderId: reminder.id,
      task: parsed.taskText,
      time: parsed.reminderTime,
    });
  }

  private async handleListReminders(user: User): Promise<void> {
    const reminders = await ReminderModel.getUpcomingReminders(user.id, 10);

    if (reminders.length === 0) {
      await whatsappService.sendTextMessage(
        user.phone_number,
        `You have no upcoming reminders. 📭\n\nSend me a message like "call mom tomorrow at 5pm" to create one!`
      );
      return;
    }

    let message = `📋 Your upcoming reminders:\n\n`;

    reminders.forEach((reminder, index) => {
      const formattedTime = nlpService.formatReminderTime(
        new Date(reminder.reminder_time),
        user.timezone
      );
      message += `${index + 1}. ${reminder.task_text}\n   🕐 ${formattedTime}\n\n`;
    });

    message += `\nTo edit: "edit 1"\nTo delete: "delete 1"`;

    await whatsappService.sendTextMessage(user.phone_number, message);
  }

  private async handleReminderAction(user: User, text: string): Promise<void> {
    const editMatch = text.match(/^edit\s+(\d+)$/);
    const deleteMatch = text.match(/^delete\s+(\d+)$/);

    if (editMatch) {
      const index = parseInt(editMatch[1]) - 1;
      const reminders = await ReminderModel.getUpcomingReminders(user.id, 20);

      if (index < 0 || index >= reminders.length) {
        await whatsappService.sendTextMessage(
          user.phone_number,
          `Invalid reminder number. Type "list" to see your reminders.`
        );
        return;
      }

      const reminder = reminders[index];
      await SessionModel.update(user.id, {
        state: 'edit_reminder',
        context: { reminder_id: reminder.id },
      });

      await whatsappService.sendButtonMessage(
        user.phone_number,
        `What would you like to change about:\n"${reminder.task_text}"?`,
        [
          { id: 'edit_time', title: 'Change Time' },
          { id: 'edit_task', title: 'Change Task' },
          { id: 'cancel_edit', title: 'Cancel' },
        ]
      );
    } else if (deleteMatch) {
      const index = parseInt(deleteMatch[1]) - 1;
      const reminders = await ReminderModel.getUpcomingReminders(user.id, 20);

      if (index < 0 || index >= reminders.length) {
        await whatsappService.sendTextMessage(
          user.phone_number,
          `Invalid reminder number. Type "list" to see your reminders.`
        );
        return;
      }

      const reminder = reminders[index];
      await ReminderModel.softDelete(reminder.id);
      await reminderQueue.cancelReminder(reminder.id);

      await whatsappService.sendTextMessage(
        user.phone_number,
        `✅ Reminder deleted: "${reminder.task_text}"`
      );
    }
  }

  private async handleEditReminderField(
    user: User,
    session: any,
    messageText: string
  ): Promise<void> {
    const reminderId = session.context.reminder_id;
    const editField = session.context.edit_field;

    const reminder = await ReminderModel.findById(reminderId);
    if (!reminder) {
      await whatsappService.sendTextMessage(
        user.phone_number,
        `Reminder not found. Type "list" to see your reminders.`
      );
      await SessionModel.setState(user.id, 'active');
      return;
    }

    if (editField === 'time') {
      const parsed = nlpService.parseReminder(
        `reminder ${messageText}`,
        user.timezone
      );

      if (!parsed || parsed.reminderTime < new Date()) {
        await whatsappService.sendTextMessage(
          user.phone_number,
          `I couldn't understand that time. Please try again with something like "tomorrow at 5pm" or "next Monday at 9am".`
        );
        return;
      }

      await ReminderModel.update(reminderId, {
        reminder_time: parsed.reminderTime,
      });

      await reminderQueue.rescheduleReminder(reminder, parsed.reminderTime);

      const formattedTime = nlpService.formatReminderTime(parsed.reminderTime, user.timezone);
      await whatsappService.sendTextMessage(
        user.phone_number,
        `✅ Reminder updated!\n\nNew time: ${formattedTime}`
      );

      await SessionModel.setState(user.id, 'active');
    } else if (editField === 'task') {
      await ReminderModel.update(reminderId, {
        task_text: messageText,
      });

      await whatsappService.sendTextMessage(
        user.phone_number,
        `✅ Reminder updated!\n\nNew task: "${messageText}"`
      );

      await SessionModel.setState(user.id, 'active');
    }
  }

  private async handleHelp(user: User): Promise<void> {
    const helpText = `📖 *Help Guide*\n\n` +
      `*Creating Reminders:*\n` +
      `• "call Sarah tomorrow at 9pm"\n` +
      `• "meeting in 2 hours"\n` +
      `• "dentist next Friday at 10am"\n` +
      `• "gym tomorrow morning"\n\n` +
      `*Commands:*\n` +
      `• list - View all reminders\n` +
      `• edit [number] - Edit a reminder\n` +
      `• delete [number] - Delete a reminder\n` +
      `• help - Show this help\n` +
      `• start - Restart setup\n\n` +
      `Just send me natural language and I'll figure it out! 😊`;

    await whatsappService.sendTextMessage(user.phone_number, helpText);
  }
}
