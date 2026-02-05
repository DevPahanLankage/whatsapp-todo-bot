import { Request, Response } from 'express';
import { whatsappService } from '../services/whatsapp.service';
import { UserModel } from '../models/User';
import { SessionModel } from '../models/Session';
import { logger } from '../utils/logger';
import { MessageProcessor } from './message.processor';

export class WebhookController {
  private messageProcessor: MessageProcessor;

  constructor() {
    this.messageProcessor = new MessageProcessor();
  }

  /**
   * GET /webhook - Verify webhook
   */
  async verify(req: Request, res: Response): Promise<void> {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode && token && challenge) {
      const verifiedChallenge = whatsappService.verifyWebhook(
        mode as string,
        token as string,
        challenge as string
      );

      if (verifiedChallenge) {
        res.status(200).send(verifiedChallenge);
        return;
      }
    }

    res.status(403).send('Verification failed');
  }

  /**
   * POST /webhook - Handle incoming messages
   */
  async handleMessage(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body;

      // Quickly respond to WhatsApp
      res.status(200).send('OK');

      // Process webhook data
      if (body.object === 'whatsapp_business_account') {
        for (const entry of body.entry) {
          for (const change of entry.changes) {
            if (change.field === 'messages') {
              await this.processMessage(change.value);
            }
          }
        }
      }
    } catch (error) {
      logger.error('Webhook processing error:', error);
      // Still return 200 to prevent WhatsApp from retrying
      if (!res.headersSent) {
        res.status(200).send('OK');
      }
    }
  }

  /**
   * Process individual message
   */
  private async processMessage(value: any): Promise<void> {
    try {
      const messages = value.messages;
      if (!messages || messages.length === 0) return;

      const message = messages[0];
      const from = message.from;
      const messageType = message.type;

      // Only process text messages for now
      if (messageType !== 'text' && messageType !== 'interactive') {
        await whatsappService.sendTextMessage(
          from,
          'Sorry, I can only process text messages at the moment.'
        );
        return;
      }

      // Mark as read
      if (message.id) {
        await whatsappService.markAsRead(message.id);
      }

      // Get or create user
      let user = await UserModel.findByPhone(from);
      if (!user) {
        user = await UserModel.create({ phone_number: from });
        logger.info('New user created', { phone: from, userId: user.id });
      }

      // Update last active
      await UserModel.updateLastActive(user.id);

      // Get message text
      let messageText: string;
      let interactiveResponse: string | null = null;

      if (messageType === 'text') {
        messageText = message.text.body.trim();
      } else if (messageType === 'interactive') {
        // Handle button/list responses
        if (message.interactive.type === 'button_reply') {
          interactiveResponse = message.interactive.button_reply.id;
          messageText = message.interactive.button_reply.title;
        } else if (message.interactive.type === 'list_reply') {
          interactiveResponse = message.interactive.list_reply.id;
          messageText = message.interactive.list_reply.title;
        } else {
          messageText = '';
        }
      } else {
        messageText = '';
      }

      // Process the message
      await this.messageProcessor.process(
        user,
        messageText,
        interactiveResponse
      );

    } catch (error) {
      logger.error('Error processing message:', error);
    }
  }
}
