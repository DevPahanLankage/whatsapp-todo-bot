# 📖 API Documentation

## Overview

The WhatsApp To-Do Bot is a webhook-based system that integrates with Meta's WhatsApp Business Cloud API. This document covers the internal APIs and webhook contracts.

---

## Webhook Endpoints

### GET /webhook

**Purpose:** WhatsApp webhook verification

**Query Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| hub.mode | string | Yes | Must be "subscribe" |
| hub.verify_token | string | Yes | Your verification token |
| hub.challenge | string | Yes | Challenge string to echo back |

**Response:**
- **200 OK**: Returns the challenge string
- **403 Forbidden**: Verification failed

**Example:**
```http
GET /webhook?hub.mode=subscribe&hub.verify_token=your_token&hub.challenge=challenge_string
```

---

### POST /webhook

**Purpose:** Receive incoming WhatsApp messages

**Headers:**
```
Content-Type: application/json
X-Hub-Signature-256: sha256=<signature>
```

**Request Body:**
```json
{
  "object": "whatsapp_business_account",
  "entry": [{
    "id": "BUSINESS_ACCOUNT_ID",
    "changes": [{
      "value": {
        "messaging_product": "whatsapp",
        "metadata": {
          "display_phone_number": "PHONE_NUMBER",
          "phone_number_id": "PHONE_NUMBER_ID"
        },
        "contacts": [{
          "profile": {
            "name": "USER_NAME"
          },
          "wa_id": "PHONE_NUMBER"
        }],
        "messages": [{
          "from": "SENDER_PHONE",
          "id": "MESSAGE_ID",
          "timestamp": "TIMESTAMP",
          "text": {
            "body": "MESSAGE_TEXT"
          },
          "type": "text"
        }]
      },
      "field": "messages"
    }]
  }]
}
```

**Response:**
- **200 OK**: Always return 200 to prevent retries

---

## Internal Services

### WhatsAppService

#### sendTextMessage(to: string, message: string)

Send a text message to a WhatsApp user.

**Parameters:**
- `to`: Phone number (with country code, e.g., "14155551234")
- `message`: Text message content (max 4096 characters)

**Returns:** Promise<string | null> - Message ID or null

**Example:**
```typescript
await whatsappService.sendTextMessage(
  '14155551234',
  'Hello! This is a reminder.'
);
```

#### sendButtonMessage(to: string, bodyText: string, buttons: Button[])

Send an interactive message with buttons.

**Parameters:**
- `to`: Phone number
- `bodyText`: Main message text
- `buttons`: Array of button objects (max 3)

**Button Object:**
```typescript
{
  id: string;    // Unique button ID
  title: string; // Button text (max 20 chars)
}
```

**Example:**
```typescript
await whatsappService.sendButtonMessage(
  '14155551234',
  'What would you like to do?',
  [
    { id: 'view', title: 'View Reminders' },
    { id: 'create', title: 'Create New' },
    { id: 'help', title: 'Help' }
  ]
);
```

#### sendListMessage(to: string, bodyText: string, buttonText: string, sections: Section[])

Send an interactive list message.

**Parameters:**
- `to`: Phone number
- `bodyText`: Main message text
- `buttonText`: Text for the list button
- `sections`: Array of section objects

**Section Object:**
```typescript
{
  title: string;
  rows: Array<{
    id: string;
    title: string;        // Max 24 chars
    description?: string; // Max 72 chars
  }>;
}
```

**Example:**
```typescript
await whatsappService.sendListMessage(
  '14155551234',
  'Your reminders:',
  'Select Reminder',
  [{
    title: 'Upcoming',
    rows: [
      { id: 'rem_1', title: 'Call Sarah', description: 'Today at 9:00 PM' },
      { id: 'rem_2', title: 'Team meeting', description: 'Tomorrow at 2:00 PM' }
    ]
  }]
);
```

---

### NLPService

#### parseReminder(text: string, timezone: string, referenceDate?: Date)

Parse natural language text into a structured reminder.

**Parameters:**
- `text`: Natural language reminder text
- `timezone`: User's timezone (e.g., "America/New_York")
- `referenceDate`: Optional reference date (defaults to now)

**Returns:** ParsedReminder | null

**ParsedReminder Object:**
```typescript
{
  taskText: string;      // Extracted task description
  reminderTime: Date;    // When to send reminder (UTC)
  confidence: number;    // Parsing confidence (0-1)
  parsed: object;        // Chrono-node parse result
  originalText: string;  // Original input
}
```

**Examples:**
```typescript
// Simple time
const result = nlpService.parseReminder(
  'call mom tomorrow at 5pm',
  'America/New_York'
);
// result.taskText = "call mom"
// result.reminderTime = Date (tomorrow at 5pm EST -> UTC)

// Relative time
const result = nlpService.parseReminder(
  'meeting in 2 hours',
  'UTC'
);
// result.taskText = "meeting"
// result.reminderTime = Date (now + 2 hours)

// Natural language
const result = nlpService.parseReminder(
  'dentist next Friday morning',
  'Europe/London'
);
// result.taskText = "dentist"
// result.reminderTime = Date (next Friday at 9am GMT -> UTC)
```

#### formatReminderTime(date: Date, timezone: string)

Format a date for user-friendly display.

**Returns:** string

**Examples:**
```typescript
formatReminderTime(tomorrow5pm, 'UTC')
// "Tomorrow at 5:00 PM"

formatReminderTime(nextWeek, 'America/New_York')
// "Mon, Feb 15 at 2:00 PM"
```

---

### Database Models

#### UserModel

**Methods:**

```typescript
// Find user by phone number
static async findByPhone(phoneNumber: string): Promise<User | null>

// Find user by ID
static async findById(id: string): Promise<User | null>

// Create new user
static async create(data: {
  phone_number: string;
  name?: string;
  timezone?: string;
}): Promise<User>

// Update user
static async update(id: string, data: Partial<User>): Promise<User | null>

// Complete setup
static async completeSetup(
  id: string,
  name: string,
  timezone: string
): Promise<User | null>

// Soft delete
static async softDelete(id: string): Promise<void>

// Get user statistics
static async getStats(userId: string): Promise<UserStats>
```

#### ReminderModel

**Methods:**

```typescript
// Create reminder
static async create(data: {
  user_id: string;
  task_text: string;
  original_message: string;
  reminder_time: Date;
  timezone: string;
  parsed_data?: object;
  metadata?: object;
}): Promise<Reminder>

// Find by ID
static async findById(id: string): Promise<Reminder | null>

// Find user's reminders
static async findByUser(
  userId: string,
  status?: ReminderStatus
): Promise<Reminder[]>

// Get pending reminders (for worker)
static async getPendingReminders(limit?: number): Promise<Reminder[]>

// Get upcoming reminders (for user)
static async getUpcomingReminders(
  userId: string,
  limit?: number
): Promise<Reminder[]>

// Update reminder
static async update(id: string, data: Partial<Reminder>): Promise<Reminder | null>

// Status updates
static async markAsSent(id: string): Promise<void>
static async markAsFailed(id: string, incrementRetry?: boolean): Promise<void>
static async cancel(id: string): Promise<void>

// Delete
static async softDelete(id: string): Promise<void>
static async deleteOldReminders(daysOld?: number): Promise<number>

// Statistics
static async getCountByStatus(userId: string): Promise<Record<string, number>>
```

#### SessionModel

**Methods:**

```typescript
// Get active session
static async get(userId: string): Promise<UserSession | null>

// Create session
static async create(
  userId: string,
  state: string,
  context?: object
): Promise<UserSession>

// Update session
static async update(userId: string, data: {
  state?: string;
  context?: object;
  previous_state?: string;
}): Promise<UserSession | null>

// Quick updates
static async setState(userId: string, state: string): Promise<void>
static async setContext(userId: string, context: object): Promise<void>

// Delete session
static async delete(userId: string): Promise<void>

// Cleanup
static async cleanupExpired(): Promise<number>
```

---

## Queue System

### ReminderQueue

**Methods:**

```typescript
// Schedule a reminder
async scheduleReminder(reminder: Reminder): Promise<void>

// Cancel a reminder
async cancelReminder(reminderId: string): Promise<void>

// Reschedule a reminder
async rescheduleReminder(reminder: Reminder, newTime: Date): Promise<void>

// Get queue statistics
async getStats(): Promise<{
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
  total: number;
}>

// Close connections
async close(): Promise<void>
```

**Job Data:**
```typescript
{
  reminderId: string;
  userId: string;
  taskText: string;
  reminderTime: Date;
}
```

---

## Message Flow

### User States

The bot uses a state machine to track conversation flow:

| State | Description | Next States |
|-------|-------------|-------------|
| `new` | New user, never interacted | `setup_name` |
| `setup_name` | Waiting for name | `setup_timezone` |
| `setup_timezone` | Waiting for timezone | `active` |
| `active` | Normal operation, accepts reminders | Any |
| `edit_reminder` | User is editing a reminder | `edit_reminder_field`, `active` |
| `edit_reminder_field` | Editing specific field | `active` |

### Command Processing

**Global Commands** (work in any state):
- `start` / `/start` - Restart onboarding
- `help` / `/help` - Show help message
- `list` / `/list` - Show all reminders
- `edit [number]` - Edit reminder by number
- `delete [number]` - Delete reminder by number

**State-Specific Processing:**
- `setup_name`: Any text becomes the user's name
- `setup_timezone`: Validates timezone format
- `active`: Attempts to parse as reminder
- `edit_reminder_field`: Updates the reminder field

---

## Error Handling

### Error Types

1. **Validation Errors**
   - Invalid timezone
   - Past reminder time
   - Malformed input

2. **System Errors**
   - Database connection failure
   - Redis connection failure
   - WhatsApp API errors

3. **Business Logic Errors**
   - User not found
   - Reminder already sent
   - Rate limit exceeded

### Error Responses

```typescript
// User-facing errors (WhatsApp message)
await whatsappService.sendTextMessage(
  phoneNumber,
  'Sorry, I couldn\'t understand that. Try "help" for examples.'
);

// System errors (logged, not sent to user)
logger.error('Database error:', error);
await whatsappService.sendTextMessage(
  phoneNumber,
  'Something went wrong. Please try again later.'
);
```

---

## Rate Limits

### API Endpoints

| Endpoint | Rate Limit | Window |
|----------|-----------|--------|
| GET /webhook | 100 req | 15 min |
| POST /webhook | 10 req | 1 min |
| GET /health | Unlimited | - |

### WhatsApp API

**Meta Cloud API Limits:**
- 80 messages/second (free tier)
- 1000 free conversations/month
- After free tier: $0.005-0.015/conversation

### Database Queries

- Connection pool: 20 connections
- Query timeout: 30 seconds
- Slow query warning: > 1 second

---

## Testing

### Manual Testing

```bash
# Send test reminder
curl -X POST http://localhost:3000/webhook \
  -H "Content-Type: application/json" \
  -d '{
    "object": "whatsapp_business_account",
    "entry": [{
      "changes": [{
        "value": {
          "messages": [{
            "from": "14155551234",
            "text": { "body": "test in 1 minute" },
            "type": "text"
          }]
        },
        "field": "messages"
      }]
    }]
  }'
```

### Health Check

```bash
curl http://localhost:3000/health
```

Expected response:
```json
{
  "status": "healthy",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "uptime": 12345,
  "database": "connected",
  "queue": {
    "waiting": 0,
    "active": 1,
    "delayed": 5
  },
  "memory": {
    "used": 45,
    "total": 512
  }
}
```

---

## Webhook Security

### Signature Verification

Meta signs webhook requests with HMAC-SHA256:

```typescript
import crypto from 'crypto';

function verifyWebhook(signature: string, body: string): boolean {
  const expectedSignature = crypto
    .createHmac('sha256', process.env.WHATSAPP_WEBHOOK_SECRET!)
    .update(body)
    .digest('hex');
  
  return crypto.timingSafeEqual(
    Buffer.from(signature.replace('sha256=', '')),
    Buffer.from(expectedSignature)
  );
}
```

**Headers:**
```
X-Hub-Signature-256: sha256=<hmac>
```

---

## Supported Time Formats

The NLP parser supports various natural language time formats:

### Absolute Times
- "tomorrow at 5pm"
- "next Friday at 10am"
- "Monday at 9:00"
- "February 15th at 2pm"
- "March 1st 2024 at 10am"

### Relative Times
- "in 2 hours"
- "in 30 minutes"
- "in 3 days"
- "in 1 week"

### Natural Language
- "tomorrow morning" (9am)
- "tomorrow afternoon" (2pm)
- "tomorrow evening" (6pm)
- "tomorrow night" (9pm)
- "next week" (next Monday at 9am)
- "next month" (1st of next month at 9am)

### Not Supported
- Recurring reminders
- Multiple times in one message
- Vague times ("later", "soon")

---

## Best Practices

### For Developers

1. **Always validate user input**
   ```typescript
   const sanitized = messageText.trim().substring(0, 1000);
   ```

2. **Use transactions for multi-step operations**
   ```typescript
   await db.transaction(async (client) => {
     await createReminder(client, data);
     await scheduleJob(client, jobData);
   });
   ```

3. **Log errors, not user data**
   ```typescript
   // ✅ Good
   logger.error('Failed to create reminder', { userId, error });
   
   // ❌ Bad
   logger.error('Failed reminder', { phoneNumber, taskText });
   ```

4. **Handle timezones correctly**
   ```typescript
   // Parse in user's timezone, store in UTC
   const userTime = parseInTimezone(text, userTimezone);
   const utcTime = zonedTimeToUtc(userTime, userTimezone);
   ```

### For Users

1. **Be specific with times**
   - Good: "tomorrow at 5:30pm"
   - Unclear: "tomorrow evening"

2. **Use standard timezone names**
   - Good: "America/New_York"
   - Bad: "EST" (ambiguous)

3. **Keep tasks concise**
   - Max 1000 characters
   - One task per message

---

## Resources

- [Meta WhatsApp API Docs](https://developers.facebook.com/docs/whatsapp/cloud-api/)
- [Chrono-node Docs](https://github.com/wanasit/chrono)
- [BullMQ Guide](https://docs.bullmq.io/)
- [Express.js Docs](https://expressjs.com/)

---

**Questions?** Check the GitHub issues or contact support.
