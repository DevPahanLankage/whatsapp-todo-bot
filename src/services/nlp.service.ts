import * as chrono from 'chrono-node';
import { format, addHours, addDays, addWeeks, addMonths, startOfDay, setHours, setMinutes } from 'date-fns';
import { zonedTimeToUtc } from 'date-fns-tz';
import { logger } from '../utils/logger';

export interface ParsedReminder {
  taskText: string;
  reminderTime: Date;
  confidence: number;
  parsed: any;
  originalText: string;
}

export class NLPService {
  /**
   * Parse natural language reminder text
   */
  parseReminder(text: string, timezone: string = 'UTC', referenceDate?: Date): ParsedReminder | null {
    const reference = referenceDate || new Date();
    
    try {
      // Use chrono-node for date/time extraction
      const results = chrono.parse(text, reference, { forwardDate: true });
      
      if (results.length === 0) {
        // Try relative time patterns
        const relativeResult = this.parseRelativeTime(text, timezone, reference);
        if (relativeResult) {
          return relativeResult;
        }
        return null;
      }

      // Get the first (most confident) result
      const parsed = results[0];
      let reminderDate = parsed.start.date();
      
      // Convert to the user's timezone
      // (chrono parses in local time, we need to interpret it in user's timezone)
      const year = reminderDate.getFullYear();
      const month = reminderDate.getMonth();
      const day = reminderDate.getDate();
      const hour = reminderDate.getHours();
      const minute = reminderDate.getMinutes();
      
      // Create date in user's timezone and convert to UTC
      const dateInUserTz = new Date(year, month, day, hour, minute);
      const utcDate = zonedTimeToUtc(dateInUserTz, timezone);
      
      // If the parsed date is in the past, try to make it future
      if (utcDate < new Date()) {
        // If it's just a time (e.g., "9pm"), add it to tomorrow
        if (!parsed.start.isCertain('day')) {
          const tomorrow = addDays(utcDate, 1);
          if (tomorrow > new Date()) {
            reminderDate = tomorrow;
          }
        }
      }

      // Extract task text by removing the date/time portion
      const taskText = this.extractTaskText(text, parsed.text);

      return {
        taskText: taskText.trim(),
        reminderTime: utcDate,
        confidence: this.calculateConfidence(parsed),
        parsed: {
          text: parsed.text,
          start: parsed.start.date(),
          certainty: {
            day: parsed.start.isCertain('day'),
            hour: parsed.start.isCertain('hour'),
            minute: parsed.start.isCertain('minute'),
          },
        },
        originalText: text,
      };
    } catch (error) {
      logger.error('NLP parsing error:', error);
      return null;
    }
  }

  /**
   * Parse relative time expressions like "in 2 hours", "tomorrow morning"
   */
  private parseRelativeTime(text: string, timezone: string, reference: Date): ParsedReminder | null {
    const patterns = [
      // "in X hours/minutes/days"
      { regex: /in\s+(\d+)\s+(hour|hours|hr|hrs)/i, unit: 'hours' },
      { regex: /in\s+(\d+)\s+(minute|minutes|min|mins)/i, unit: 'minutes' },
      { regex: /in\s+(\d+)\s+(day|days)/i, unit: 'days' },
      { regex: /in\s+(\d+)\s+(week|weeks)/i, unit: 'weeks' },
      
      // "tomorrow morning/afternoon/evening"
      { regex: /tomorrow\s+(morning|afternoon|evening|night)/i, special: 'tomorrow' },
      { regex: /tomorrow/i, special: 'tomorrow-default' },
      
      // "next week/month"
      { regex: /next\s+week/i, special: 'next-week' },
      { regex: /next\s+month/i, special: 'next-month' },
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern.regex);
      if (match) {
        let reminderTime: Date;
        let matchedText = match[0];

        if (pattern.special) {
          switch (pattern.special) {
            case 'tomorrow':
              const timeOfDay = match[1].toLowerCase();
              reminderTime = addDays(reference, 1);
              reminderTime = this.setTimeOfDay(reminderTime, timeOfDay);
              break;
            case 'tomorrow-default':
              reminderTime = addDays(reference, 1);
              reminderTime = setHours(setMinutes(reminderTime, 0), 9); // 9 AM
              break;
            case 'next-week':
              reminderTime = addWeeks(reference, 1);
              reminderTime = setHours(setMinutes(reminderTime, 0), 9);
              break;
            case 'next-month':
              reminderTime = addMonths(reference, 1);
              reminderTime = setHours(setMinutes(reminderTime, 0), 9);
              break;
            default:
              continue;
          }
        } else {
          const amount = parseInt(match[1]);
          switch (pattern.unit) {
            case 'hours':
              reminderTime = addHours(reference, amount);
              break;
            case 'minutes':
              reminderTime = addHours(reference, amount / 60);
              break;
            case 'days':
              reminderTime = addDays(reference, amount);
              break;
            case 'weeks':
              reminderTime = addWeeks(reference, amount);
              break;
            default:
              continue;
          }
        }

        const utcDate = zonedTimeToUtc(reminderTime, timezone);
        const taskText = text.replace(match[0], '').trim();

        return {
          taskText,
          reminderTime: utcDate,
          confidence: 0.8,
          parsed: {
            text: matchedText,
            pattern: pattern.regex.source,
          },
          originalText: text,
        };
      }
    }

    return null;
  }

  /**
   * Set time of day based on natural language
   */
  private setTimeOfDay(date: Date, timeOfDay: string): Date {
    let hour = 9; // default
    
    switch (timeOfDay.toLowerCase()) {
      case 'morning':
        hour = 9;
        break;
      case 'afternoon':
        hour = 14;
        break;
      case 'evening':
        hour = 18;
        break;
      case 'night':
        hour = 21;
        break;
    }

    return setHours(setMinutes(date, 0), hour);
  }

  /**
   * Extract task text from original message
   */
  private extractTaskText(original: string, dateText: string): string {
    // Remove the date/time portion
    let task = original.replace(dateText, '').trim();
    
    // Clean up common artifacts
    task = task.replace(/^(to|at|on|for|remind me to|remind me|reminder to|reminder)\s+/i, '');
    task = task.replace(/\s+(at|on|in|for|around)\s*$/i, '');
    
    return task || original;
  }

  /**
   * Calculate confidence score
   */
  private calculateConfidence(parsed: any): number {
    let confidence = 0.5;
    
    if (parsed.start.isCertain('day')) confidence += 0.2;
    if (parsed.start.isCertain('hour')) confidence += 0.2;
    if (parsed.start.isCertain('minute')) confidence += 0.1;
    
    return Math.min(confidence, 1.0);
  }

  /**
   * Format date for user display
   */
  formatReminderTime(date: Date, timezone: string = 'UTC'): string {
    try {
      const now = new Date();
      const diff = date.getTime() - now.getTime();
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));

      if (days === 0) {
        return `Today at ${format(date, 'h:mm a')}`;
      } else if (days === 1) {
        return `Tomorrow at ${format(date, 'h:mm a')}`;
      } else if (days < 7) {
        return format(date, 'EEEE \'at\' h:mm a');
      } else {
        return format(date, 'MMM d, yyyy \'at\' h:mm a');
      }
    } catch (error) {
      return format(date, 'PPpp');
    }
  }
}

export const nlpService = new NLPService();
